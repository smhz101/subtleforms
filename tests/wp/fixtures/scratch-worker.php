<?php
// phpcs:disable -- Test helper; not shipped in production plugin.
/**
 * One request in a race: loads WordPress, connects to a scratch database,
 * prints "ready", waits for the go file, runs one action and prints the
 * result as JSON. Started by ScratchDatabase::race().
 *
 * Usage: php scratch-worker.php <scratch db> <go file> <action> [args...]
 *
 * Actions:
 *   lock                 Try to take the upgrade lock (it is not released).
 *   save <form id>       Save a new schema version for the form.
 */

if ( 'cli' !== PHP_SAPI ) {
	exit( 1 );
}

list( , $sf_scratch, $sf_go, $sf_action ) = $argv;
$sf_args = array_slice( $argv, 4 );

$_SERVER['HTTP_HOST']   = getenv( 'WP_HOST' ) ?: 'localhost';
$_SERVER['SERVER_NAME'] = $_SERVER['HTTP_HOST'];
$_SERVER['REQUEST_URI'] = '/';
$_SERVER['REMOTE_ADDR'] = '127.0.0.1';
// No scheduled jobs run against the site's database from a worker.
$GLOBALS['wp_filter']['pre_get_ready_cron_jobs'][10][] = array(
	'function'      => static function () {
		return array();
	},
	'accepted_args' => 1,
);
define( 'WP_USE_THEMES', false );
require_once getenv( 'WP_LOAD' ) ?: '/home/claude/wp/site/wp-load.php';
require_once dirname( __DIR__ ) . '/ScratchDatabase.php';

$GLOBALS['wpdb'] = \SubtleForms\Tests\WP\ScratchDatabase::connect( $sf_scratch );
wp_cache_flush();

echo "ready\n";
flush();
while ( ! file_exists( $sf_go ) ) {
	usleep( 500 );
}

try {
	switch ( $sf_action ) {
		case 'lock':
			$take = new ReflectionMethod( \SubtleForms\Activator::class, 'acquire_upgrade_lock' );
			$take->setAccessible( true );
			$sf_result = array( 'locked' => (bool) $take->invoke( null ) );
			break;
		case 'save':
			$repo    = new \SubtleForms\Repositories\FormsRepository();
			$version = $repo->saveSchemaVersion(
				(int) $sf_args[0],
				array(
					'schema_version' => 1,
					'metadata'       => array( 'name' => 'race', 'title' => 'Race ' . getmypid() ),
					'fields'         => array(),
				)
			);
			$sf_result = array( 'version' => $version );
			break;
		case 'publish':
			// Save and publish, as the builder's publish does.
			$repo    = new \SubtleForms\Repositories\FormsRepository();
			$version = $repo->saveSchemaVersion(
				(int) $sf_args[0],
				array(
					'schema_version' => 1,
					'metadata'       => array( 'name' => 'f', 'title' => 'Published', 'type' => 'regular' ),
					'fields'         => array(),
				),
				true
			);
			$sf_result = array( 'version' => $version );
			break;
		default:
			$sf_result = array( 'error' => 'unknown action' );
	}
} catch ( \Throwable $e ) {
	$sf_result = array( 'error' => $e->getMessage() );
}

echo wp_json_encode( $sf_result );
