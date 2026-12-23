<?php
// phpcs:disable -- Unit test stubs; not shipped in production plugin.
/**
 * WordPress stand-ins for running Activator in a unit test process.
 *
 * @package SubtleForms\Tests
 */

defined( 'SUBTLEFORMS_VERSION' ) || define( 'SUBTLEFORMS_VERSION', '2.4.0' );
defined( 'SUBTLEFORMS_PLUGIN_BASENAME' ) || define( 'SUBTLEFORMS_PLUGIN_BASENAME', 'subtleforms/subtleforms.php' );
defined( 'ARRAY_A' ) || define( 'ARRAY_A', 'ARRAY_A' );

if ( ! function_exists( 'add_option' ) ) {
	function add_option( $name, $value = '', $deprecated = '', $autoload = null ) {
		if ( array_key_exists( $name, $GLOBALS['sf_test_options'] ) ) {
			return false;
		}
		$GLOBALS['sf_test_options'][ $name ] = $value;
		return true;
	}
}

if ( ! function_exists( 'delete_option' ) ) {
	function delete_option( $name ) {
		unset( $GLOBALS['sf_test_options'][ $name ] );
		return true;
	}
}

if ( ! function_exists( 'update_option' ) ) {
	function update_option( $name, $value, $autoload = null ) {
		$GLOBALS['sf_test_options'][ $name ] = $value;
		return true;
	}
}

if ( ! function_exists( 'wp_next_scheduled' ) ) {
	function wp_next_scheduled( $hook, $args = array() ) {
		foreach ( $GLOBALS['sf_test_scheduled'] as $event ) {
			if ( $event['hook'] === $hook ) {
				return $event['time'];
			}
		}
		return false;
	}
}

if ( ! function_exists( 'wp_schedule_single_event' ) ) {
	function wp_schedule_single_event( $time, $hook, $args = array(), $wp_error = false ) {
		$GLOBALS['sf_test_scheduled'][] = array( 'time' => $time, 'hook' => $hook, 'recurrence' => null );
		return true;
	}
}

if ( ! function_exists( 'wp_schedule_event' ) ) {
	function wp_schedule_event( $time, $recurrence, $hook, $args = array(), $wp_error = false ) {
		$GLOBALS['sf_test_scheduled'][] = array( 'time' => $time, 'hook' => $hook, 'recurrence' => $recurrence );
		return true;
	}
}

if ( ! function_exists( 'flush_rewrite_rules' ) ) {
	function flush_rewrite_rules( $hard = true ) {}
}

if ( ! function_exists( 'esc_html__' ) ) {
	function esc_html__( $text, $domain = 'default' ) {
		return $text;
	}
}

if ( ! function_exists( 'wp_cache_delete' ) ) {
	function wp_cache_delete( $key, $group = '' ) {
		return true;
	}
}

/**
 * Fake database: every table exists and has the current columns, and the
 * form schemas table has its unique version index. The upgrade lock
 * statements act on $GLOBALS['sf_test_options'] the way MySQL would.
 */
class SF_Activator_Wpdb {
	public $prefix     = 'wp_';
	public $options    = 'wp_options';
	public $last_error = '';

	/** Whether the unique version index exists. */
	public $has_index = true;

	/** Whether ALTER TABLE ... ADD UNIQUE KEY succeeds. */
	public $index_can_be_added = true;

	/** Table names that do not exist until dbDelta has created them. */
	public $missing_tables = array();

	/** Every statement run through query(). */
	public $queries = array();

	private $suppress = false;

	public function get_charset_collate() {
		return '';
	}

	public function suppress_errors( $suppress = true ) {
		$old            = $this->suppress;
		$this->suppress = (bool) $suppress;
		return $old;
	}

	public function get_var( $sql ) {
		if ( preg_match( "/SHOW TABLES LIKE '([^']+)'/", (string) $sql, $m ) ) {
			$table = stripslashes( $m[1] );
			if ( in_array( $table, $this->missing_tables, true ) ) {
				foreach ( $GLOBALS['sf_test_dbdelta'] as $created ) {
					if ( false !== strpos( (string) $created, "CREATE TABLE {$table} " ) ) {
						return $table;
					}
				}
				return null;
			}
			return $table;
		}
		return null;
	}

	public function get_row( $sql, $output = null ) {
		return null;
	}

	public function get_results( $sql, $output = null ) {
		$sql = trim( (string) $sql );
		if ( 0 === stripos( $sql, 'SHOW INDEX' ) ) {
			return $this->has_index ? array( array( 'Key_name' => 'form_version' ) ) : array();
		}
		// SHOW COLUMNS: report each column as present, so nothing is altered.
		return 0 === stripos( $sql, 'SHOW COLUMNS' ) ? array( (object) array( 'Field' => 'x' ) ) : array();
	}

	public function get_col( $sql ) {
		return array();
	}

	public function query( $sql ) {
		$sql              = (string) $sql;
		$this->queries[]  = $sql;
		$this->last_error = '';
		$options          = &$GLOBALS['sf_test_options'];

		if ( preg_match( "/^INSERT IGNORE INTO wp_options .* VALUES \('([^']+)', '([^']*)'/", $sql, $m ) ) {
			if ( array_key_exists( $m[1], $options ) ) {
				return 0;
			}
			$options[ $m[1] ] = $m[2];
			return 1;
		}
		if ( preg_match( "/^UPDATE wp_options SET option_value = '([^']*)' WHERE option_name = '([^']+)' AND .* < (\d+)$/", $sql, $m ) ) {
			if ( ! array_key_exists( $m[2], $options ) || (int) $options[ $m[2] ] >= (int) $m[3] ) {
				return 0;
			}
			$options[ $m[2] ] = $m[1];
			return 1;
		}
		if ( preg_match( "/^DELETE FROM wp_options WHERE option_name = '([^']+)' AND option_value = '([^']*)'$/", $sql, $m ) ) {
			if ( array_key_exists( $m[1], $options ) && (string) $options[ $m[1] ] === $m[2] ) {
				unset( $options[ $m[1] ] );
				return 1;
			}
			return 0;
		}
		if ( false !== stripos( $sql, 'ADD UNIQUE KEY form_version' ) ) {
			if ( ! $this->index_can_be_added ) {
				$this->last_error = "Duplicate entry '1-1' for key 'form_version'";
				return false;
			}
			$this->has_index = true;
		}
		return 1;
	}

	public function update( $table, $data, $where ) {
		return 1;
	}

	/**
	 * Fills in %s, %d and %i like wpdb::prepare() so the statements above can
	 * be matched. Without arguments the query is returned as it is.
	 */
	public function prepare( $query, ...$args ) {
		if ( isset( $args[0] ) && is_array( $args[0] ) ) {
			$args = $args[0];
		}
		if ( ! $args ) {
			return $query;
		}
		$i = 0;
		return preg_replace_callback(
			'/%[sdi]/',
			static function ( $m ) use ( &$i, $args ) {
				$value = $args[ $i++ ] ?? '';
				return '%d' === $m[0] ? (string) (int) $value : "'" . addslashes( (string) $value ) . "'";
			},
			$query
		);
	}

	public function esc_like( $text ) {
		return $text;
	}
}
