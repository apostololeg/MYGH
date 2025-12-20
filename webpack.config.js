import ReactRefreshWebpackPlugin from '@pmmmwh/react-refresh-webpack-plugin';
import { CleanWebpackPlugin } from 'clean-webpack-plugin';
import CopyWebpackPlugin from 'copy-webpack-plugin';
import dotenv from 'dotenv';
import HtmlWebpackPlugin from 'html-webpack-plugin';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import webpack from 'webpack';

import paths from './config/paths.js';

const env = dotenv.config().parsed;
const require = createRequire(import.meta.url);

export default (_env, argv) => {
  const isDev = argv.mode === 'development';
  const config = {
    entry: `${paths.src}/main.tsx`,
    output: {
      path: paths.build,
      publicPath: '/',
      globalObject: 'self',
    },

    resolve: {
      modules: [paths.src, 'node_modules'],
      extensions: ['.js', '.jsx', '.ts', '.tsx', '.styl'],
    },

    optimization: {
      moduleIds: 'named',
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
              loader: require.resolve('babel-loader'),
              options: {
                plugins: [
                  isDev && require.resolve('react-refresh/babel'),
                ].filter(Boolean),
              },
            },
          ],
          include: [paths.src],
        },

        {
          test: /\.css$/,
          use: ['style-loader', 'css-loader'],
        },
        {
          test: /\.styl$/,
          oneOf: [
            {
              resourceQuery: /global/,
              use: [
                'style-loader',
                'css-loader',
                {
                  loader: 'postcss-loader',
                  options: {
                    postcssOptions: {
                      ident: 'postcss',
                      plugins: [
                        [
                          'postcss-preset-env',
                          { stage: 3, autoprefixer: true },
                        ],
                      ],
                    },
                  },
                },
                {
                  loader: 'stylus-loader',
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
                'style-loader',
                {
                  loader: 'css-loader',
                  options: {
                    modules: {
                      localIdentName: '[name]__[local]___[hash:base64:5]',
                    },
                  },
                },
                {
                  loader: 'postcss-loader',
                  options: {
                    postcssOptions: {
                      ident: 'postcss',
                      plugins: [
                        [
                          'postcss-preset-env',
                          { stage: 3, autoprefixer: true },
                        ],
                      ],
                    },
                  },
                },
                {
                  loader: 'stylus-loader',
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
          test: /\.(woff|woff2|eot|ttf|png|jpg|svg)$/,
          type: 'asset/resource',
        },
      ],
    },

    plugins: [
      new CleanWebpackPlugin({ verbose: true }),

      new webpack.ProvidePlugin({
        React: 'react',
      }),

      new webpack.DefinePlugin({
        'process.env.VAPID_PUBLIC_KEY': JSON.stringify(
          process.env.VAPID_PUBLIC_KEY || '',
        ),
      }),

      new HtmlWebpackPlugin({
        filename: 'index.html',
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
            from: `${paths.root}/client/common.css`,
            to: `${paths.build}/common.css`,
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
      devtool: 'source-map',
      devServer: {
        hot: true,
        port: 5173,
        historyApiFallback: true,
        proxy: {
          '/api': {
            secure: false,
            changeOrigin: true,
            logLevel: 'debug',
            target: 'http://localhost:3014',
          },
        },
        client: {
          overlay: false,
        },
      },
    });
  }

  return config;
};

