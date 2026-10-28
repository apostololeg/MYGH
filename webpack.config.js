import { CleanWebpackPlugin } from "clean-webpack-plugin";
import CopyWebpackPlugin from "copy-webpack-plugin";
import HtmlWebpackPlugin from "html-webpack-plugin";
import ReactRefreshWebpackPlugin from "@pmmmwh/react-refresh-webpack-plugin";
import { createRequire } from "module";
import dotenv from "dotenv";
import path from "path";
import paths from "./config/paths.js";
import webpack from "webpack";

dotenv.config();
const require = createRequire(import.meta.url);
const uiSrc = path.resolve(paths.root, "../ui/src");
const { version } = require("./package.json");

export default (_env, argv) => {
  const isDev = argv.mode === "development";
  const config = {
    entry: `${paths.src}/main.tsx`,
    output: {
      path: paths.build,
      publicPath: "/",
      globalObject: "self",
    },

    resolve: {
      modules: [paths.src, paths.modules, "node_modules"],
      extensions: [".js", ".jsx", ".ts", ".tsx", ".styl"],
      alias: {
        "@homecode/ui$": `${uiSrc}/index.ts`,
        uilib: uiSrc,
        theme: `${uiSrc}/theme.styl`,
        react: `${paths.modules}/react`,
        "react-dom": `${paths.modules}/react-dom`,
      },
    },

    optimization: {
      moduleIds: "named",
      minimize: !isDev,
    },

    module: {
      rules: [
        {
          test: /\.m?js/,
          resolve: {
            fullySpecified: false,
          },
        },
        {
          test: /\.(j|t)sx?$/,
          use: [
            {
              loader: require.resolve("babel-loader"),
              options: {
                presets: [
                  [
                    require.resolve("@babel/preset-env"),
                    { targets: "defaults" },
                  ],
                  [
                    require.resolve("@babel/preset-react"),
                    { runtime: "automatic" },
                  ],
                  require.resolve("@babel/preset-typescript"),
                ],
                plugins: [
                  isDev && require.resolve("react-refresh/babel"),
                ].filter(Boolean),
              },
            },
          ],
          include: [paths.src, uiSrc],
        },

        {
          test: /\.css$/,
          use: ["style-loader", "css-loader"],
        },
        {
          test: /\.styl$/,
          oneOf: [
            {
              resourceQuery: /global/,
              use: [
                "style-loader",
                "css-loader",
                {
                  loader: "postcss-loader",
                  options: {
                    postcssOptions: {
                      ident: "postcss",
                      plugins: [
                        [
                          "postcss-preset-env",
                          { stage: 3, autoprefixer: true },
                        ],
                      ],
                    },
                  },
                },
                {
                  loader: "stylus-loader",
                  options: {
                    stylusOptions: {
                      resolveURL: true,
                    },
                  },
                },
              ],
            },
            {
              use: [
                "style-loader",
                {
                  loader: "css-loader",
                  options: {
                    modules: {
                      localIdentName: "[name]__[local]___[hash:base64:5]",
                    },
                  },
                },
                {
                  loader: "postcss-loader",
                  options: {
                    postcssOptions: {
                      ident: "postcss",
                      plugins: [
                        [
                          "postcss-preset-env",
                          { stage: 3, autoprefixer: true },
                        ],
                      ],
                    },
                  },
                },
                {
                  loader: "stylus-loader",
                  options: {
                    stylusOptions: {
                      resolveURL: true,
                    },
                  },
                },
              ],
            },
          ],
        },
        {
          test: /\.svg$/,
          include: uiSrc,
          use: [
            {
              loader: require.resolve("@svgr/webpack"),
              options: {
                icon: true,
                exportType: "default",
              },
            },
          ],
        },
        {
          test: /\.(woff|woff2|eot|ttf|png|jpg|mp3)$/,
          type: "asset/resource",
        },
      ],
    },

    plugins: [
      !isDev && new CleanWebpackPlugin({ verbose: true }),

      new webpack.ProvidePlugin({
        React: "react",
      }),

      new webpack.DefinePlugin({
        "process.env.VAPID_PUBLIC_KEY": JSON.stringify(
          process.env.VAPID_PUBLIC_KEY || "",
        ),
        "process.env.APP_VERSION": JSON.stringify(version),
        "process.env.DEV_API_HOST": JSON.stringify(
          isDev ? "localhost:3014" : "",
        ),
      }),

      new HtmlWebpackPlugin({
        filename: "index.html",
        template: `${paths.src}/../index.html`,
        minify: !isDev
          ? {
              removeComments: true,
              collapseWhitespace: true,
              removeRedundantAttributes: true,
              useShortDoctype: true,
              removeEmptyAttributes: true,
              removeStyleLinkTypeAttributes: true,
              keepClosingSlash: true,
              minifyJS: true,
              minifyCSS: true,
              minifyURLs: true,
            }
          : false,
      }),

      new CopyWebpackPlugin({
        patterns: [
          {
            from: `${paths.root}/client/logo.png`,
            to: `${paths.build}/logo.png`,
          },
          {
            from: `${paths.root}/client/icon-192.png`,
            to: `${paths.build}/icon-192.png`,
          },
          {
            from: `${paths.root}/client/icon-512.png`,
            to: `${paths.build}/icon-512.png`,
          },
          {
            from: `${paths.root}/client/manifest.json`,
            to: `${paths.build}/manifest.json`,
          },
          {
            from: `${paths.src}/sw.js`,
            to: `${paths.build}/sw.js`,
          },
        ],
      }),

      isDev &&
        new ReactRefreshWebpackPlugin({
          overlay: false,
        }),
    ].filter(Boolean),

    stats: {
      children: true,
    },
  };

  if (isDev) {
    Object.assign(config, {
      devtool: "source-map",
      devServer: {
        hot: true,
        port: 5173,
        historyApiFallback: true,
        proxy: {
          "/api": {
            secure: false,
            changeOrigin: true,
            target: "http://localhost:3014",
          },
          "/ws": {
            secure: false,
            changeOrigin: true,
            target: "http://localhost:3014",
            ws: true,
            onProxyReqWs: (proxyReq, req) => {
              if (req.headers.cookie) {
                proxyReq.setHeader("cookie", req.headers.cookie);
              }
            },
          },
        },
        client: {
          overlay: false,
          webSocketURL: {
            pathname: "/webpack-hmr",
          },
        },
        webSocketServer: {
          options: {
            path: "/webpack-hmr",
          },
        },
      },
    });
  }

  return config;
};
