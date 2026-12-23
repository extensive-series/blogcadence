/**
 * PM2 Ecosystem Config — BlogCadence API
 * Enables clustering, auto-restart, and memory management
 */
module.exports = {
  apps: [{
    name:         'blogcadence-api',
    script:       'src/index.js',
    instances:    2,            // 2 workers on t2.micro (1 vCPU — use 2 for resilience)
    exec_mode:    'cluster',    // cluster mode = zero-downtime restarts
    watch:        false,
    max_memory_restart: '400M', // restart if RAM > 400MB
    env_production: {
      NODE_ENV: 'production',
    },
    // Restart policy
    restart_delay:    3000,   // wait 3s before restart
    max_restarts:     10,     // max 10 restarts per min before stopping
    min_uptime:       '5s',   // must stay up 5s to count as successful start
    // Logging
    error_file:   '/home/ubuntu/.pm2/logs/blogcadence-api-error.log',
    out_file:     '/home/ubuntu/.pm2/logs/blogcadence-api-out.log',
    merge_logs:   true,
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }],
};
