const monitor = require("pg-monitor");

function init(options) {
  monitor.setTheme("matrix");
  monitor.attach(
    options,
    process.env.NODE_ENV === "development" ? undefined : ["error"]
  );
  monitor.setLog((_message, info) => {
    info.display = process.env.NODE_ENV === "development";
  });
}

module.exports = { init };
