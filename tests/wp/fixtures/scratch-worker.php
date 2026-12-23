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

if ( '1' !== getenv( 'SUBTLEFORMS_DISPOSABLE_SITE' ) ) {
	fwrite( STDERR, "Set SUBTLEFORMS_DISPOSABLE_SITE=1: this worker runs only under the WordPress test suite on a disposable site.\n" );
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
			// Save and publish, as the builder's publish does. With a second
			// argument, the save pauses after it has read the next version:
			// it touches that file and waits four seconds before its insert.
			if ( isset( $sf_args[1] ) ) {
				$sf_paused = false;
				add_filter(
					'query',
					static function ( $sql ) use ( &$sf_paused, $sf_args ) {
						if ( ! $sf_paused && 0 === strpos( $sql, 'INSERT INTO `' . $GLOBALS['wpdb']->prefix . 'subtleforms_form_schemas`' ) ) {
							$sf_paused = true;
							touch( $sf_args[1] );
							sleep( 4 );
						}
						return $sql;
					}
				);
			}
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
		case 'submit':
			// A visitor's submission through the public REST route.
			// Arguments: form ID, visitor IP, and a submit token ('-' for a
			// token of this worker's own).
			$_SERVER['REMOTE_ADDR'] = $sf_args[1];
			wp_set_current_user( 0 );
			$sf_token = ( isset( $sf_args[2] ) && '-' !== $sf_args[2] )
				? $sf_args[2]
				: \SubtleForms\Engine\SpamProtection::issue_token( (int) $sf_args[0], time() - 60 - ( getmypid() % 1000 ) );
			$sf_request = new WP_REST_Request( 'POST', '/subtleforms/v1/submit' );
			$sf_request->set_header( 'content-type', 'application/json' );
			$sf_request->set_body(
				wp_json_encode(
					array(
						'form_id' => (int) $sf_args[0],
						'data'    => array(
							'name'             => 'Ada',
							'form_rendered_at' => $sf_token,
						),
					)
				)
			);
			$sf_response = rest_do_request( $sf_request );
			$sf_data     = $sf_response->get_data();
			$sf_result   = array(
				'status'  => $sf_response->get_status(),
				'message' => is_array( $sf_data ) ? ( $sf_data['error']['message'] ?? $sf_data['message'] ?? $sf_data['data']['message'] ?? null ) : null,
			);
			break;
		default:
			$sf_result = array( 'error' => 'unknown action' );
	}
} catch ( \Throwable $e ) {
	$sf_result = array( 'error' => $e->getMessage() );
}

// On a line of its own: database notices may be printed before it.
echo "\n" . wp_json_encode( $sf_result );
