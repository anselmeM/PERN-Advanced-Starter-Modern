const path = require("path");
const fs = require("fs");
const webpack = require("webpack");
const outputDirectory = "dist";

// Minimal replacement for html-webpack-plugin: copies public/index.html into
// dist with the bundle script injected, and copies the favicon. Avoids
// html-webpack-plugin's transitive dependencies (html-minifier-terser,
// pretty-error, renderkid) which carry unresolved audit advisories.
class CopyHtmlPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap("CopyHtmlPlugin", (compilation) => {
      compilation.hooks.processAssets.tap(
        {
          name: "CopyHtmlPlugin",
          stage: webpack.Compiler.PROCESS_ASSETS_STAGE_ADDITIONAL,
        },
        () => {
          const html = fs
            .readFileSync(path.join(__dirname, "public/index.html"), "utf8")
            .replace("</body>", '  <script src="/bundle.js"></script>\n  </body>');
          compilation.emitAsset("index.html", new webpack.sources.RawSource(html));
          compilation.emitAsset(
            "favicon.ico",
            new webpack.sources.RawSource(
              fs.readFileSync(path.join(__dirname, "public/favicon.ico"))
            )
          );
        }
      );
    });
  }
}

module.exports = {
  entry: "./src/index.js",
  output: {
    path: path.join(__dirname, outputDirectory),
    filename: "bundle.js",
    chunkFilename: "[id].chunk.js",
    clean: true
  },
  module: {
    rules: [
      {
        test: /\.(js|jsx)$/,
        exclude: /node_modules/,
        use: ["babel-loader"],
      },
      {
        test: /\.s[ac]ss$/i,
        use: [
          "style-loader",
          "css-loader",
          {
            loader: "sass-loader",
            options: {
              sassOptions: {
                silenceDeprecations: [
                  "import",
                  "global-builtin",
                  "color-functions"
                ]
              }
            }
          }
        ]
      },
      {
        test: /\.css$/,
        use: ["style-loader", "css-loader"]
      },
      {
        test: /\.(png|woff|woff2|eot|ttf|svg|jpg)$/,
        type: "asset"
      },
      {
        test: /\.(txt|md)$/,
        type: "asset/source"
      },
    ]
  },
  resolve: {
    modules: [path.resolve(__dirname, './src'), 'node_modules'],
    extensions: ['.js', '.jsx', '.json'],
    fallback: {
      path: false,
    }
  },
  devServer: {
    port: 3001,
    historyApiFallback: true,
    devMiddleware: {
      stats: "minimal"
    },
    proxy: [
      {
        context: ["/api"],
        target: "http://localhost:3000"
      }
    ]
  },
  plugins: [
    new CopyHtmlPlugin(),
    // The app never sets a non-English moment locale; skip ~130 locale
    // files that moment's context require would otherwise bundle.
    new webpack.IgnorePlugin({
      resourceRegExp: /^\.\/locale$/,
      contextRegExp: /moment$/
    })
  ]
};
