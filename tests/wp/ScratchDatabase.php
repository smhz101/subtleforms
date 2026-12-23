<?php
// phpcs:disable -- Test helper; not shipped in production plugin.
namespace SubtleForms\Tests\WP;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * A throwaway database on the same MySQL server, for tests that change or
 * drop tables and indexes. It holds its own options table and plugin tables,
 * so the site the suite runs on is never written to. While entered, the
 * global $wpdb points at it.
 */
final class ScratchDatabase {

	/** @var string */
	public $name;

	/** @var \wpdb */
	public $db;

	/** @var \wpdb|null */
	private $site;

	/**
	 * Create the database with an empty options table. Skips the test when the
	 * database user may not create databases.
	 */
	public static function create( \PHPUnit\Framework\TestCase $test ): self {
		global $wpdb;
		$self       = new self();
		$self->name = 'sf_scratch_' . bin2hex( random_bytes( 4 ) );

		$suppress = $wpdb->suppress_errors( true );
		$created  = $wpdb->query( "CREATE DATABASE `{$self->name}`" );
		$wpdb->suppress_errors( $suppress );
		if ( false === $created ) {
			$why = 'The database user cannot create a scratch database: ' . $wpdb->last_error;
			// CI sets SUBTLEFORMS_REQUIRE_SCRATCH_DB, so these tests cannot pass there by being skipped.
			if ( getenv( 'SUBTLEFORMS_REQUIRE_SCRATCH_DB' ) ) {
				$test->fail( $why );
			}
			$test->markTestSkipped( $why );
		}
		$wpdb->query( "CREATE TABLE `{$self->name}`.`{$wpdb->options}` LIKE `" . DB_NAME . "`.`{$wpdb->options}`" );

		$self->db = self::connect( $self->name );
		return $self;
	}

	/**
	 * A new connection to a scratch database, with the site's table prefix.
	 */
	public static function connect( string $name ): \wpdb {
		$db = new \wpdb( DB_USER, DB_PASSWORD, $name, DB_HOST );
		$db->set_prefix( $GLOBALS['table_prefix'] ?? 'wp_' );
		$db->suppress_errors( false );
		return $db;
	}

	/** Point the global $wpdb at the scratch database. */
	public function enter(): void {
		if ( null === $this->site ) {
			$this->site      = $GLOBALS['wpdb'];
			$GLOBALS['wpdb'] = $this->db;
			wp_cache_flush();
		}
	}

	/** Point the global $wpdb back at the site's database. */
	public function leave(): void {
		if ( null !== $this->site ) {
			$GLOBALS['wpdb'] = $this->site;
			$this->site      = null;
			wp_cache_flush();
		}
	}

	/** Leave and drop the database. */
	public function drop(): void {
		$this->leave();
		$GLOBALS['wpdb']->query( "DROP DATABASE IF EXISTS `{$this->name}`" );
		$this->db->close();
	}

	/**
	 * Run a PHP worker for each action at the same moment, each in its own
	 * process with its own database connection, and return what each printed.
	 *
	 * @param array    $actions Worker actions (see fixtures/scratch-worker.php):
	 *                          a name, or array( name, ...own arguments ).
	 * @param string[] $args    Extra arguments for every worker.
	 * @return array<int, mixed> Decoded JSON results, in the order given.
	 */
	public function race( array $actions, array $args = array() ): array {
		return $this->finish( $this->start( $actions, $args ) );
	}

	/**
	 * Start workers and let them go once all have loaded WordPress; does not
	 * wait for them to finish.
	 *
	 * @param string[] $actions Worker actions.
	 * @param string[] $args    Extra arguments for every worker.
	 * @return array{go:string, running:array} Handle for finish() and running().
	 */
	public function start( array $actions, array $args = array() ): array {
		$go      = tempnam( sys_get_temp_dir(), 'sfgo' );
		unlink( $go );
		$worker  = __DIR__ . '/fixtures/scratch-worker.php';
		$running = array();
		foreach ( $actions as $i => $action ) {
			// An action is a name, or an array of the name and this worker's own arguments.
			$cmd = array_merge( array( PHP_BINARY, $worker, $this->name, $go ), is_array( $action ) ? array_map( 'strval', $action ) : array_merge( array( $action ), $args ) );
			$proc = proc_open( $cmd, array( 1 => array( 'pipe', 'w' ), 2 => array( 'pipe', 'w' ) ), $pipes );
			$running[ $i ] = array( $proc, $pipes );
		}

		// Wait until every worker has loaded WordPress, then let them all go.
		foreach ( $running as $i => $run ) {
			$line = fgets( $run[1][1] );
			if ( "ready\n" !== $line ) {
				throw new \RuntimeException( 'Worker did not start: ' . $line . stream_get_contents( $run[1][2] ) );
			}
		}
		touch( $go );
		return array(
			'go'      => $go,
			'running' => $running,
		);
	}

	/** Whether any worker of a start() handle is still running. */
	public function running( array $handle ): bool {
		foreach ( $handle['running'] as $run ) {
			if ( proc_get_status( $run[0] )['running'] ) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Wait for the workers of a start() handle.
	 *
	 * @return array<int, mixed> Decoded JSON results, in the order given.
	 */
	public function finish( array $handle ): array {
		$go      = $handle['go'];
		$results = array();
		foreach ( $handle['running'] as $i => $run ) {
			$out           = stream_get_contents( $run[1][1] );
			$err           = stream_get_contents( $run[1][2] );
			proc_close( $run[0] );
			$lines         = preg_split( '/\R/', trim( (string) $out ) );
			$decoded       = json_decode( (string) end( $lines ), true );
			$results[ $i ] = null === $decoded ? array( 'error' => trim( $out . ' ' . $err ) ) : $decoded;
		}
		unlink( $go );
		return $results;
	}
}
