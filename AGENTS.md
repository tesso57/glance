# Pi 拡張の依存関係

Pi 拡張で `typebox` またはそのサブパス（`typebox/value` など）を import するときは、`package.json` の `peerDependencies` に `"typebox": "*"` を宣言する。Pi が実行時に `typebox` を提供するため、`dependencies` には追加しない。型チェックやテストに必要なバージョンは `devDependencies` に指定し、依存宣言を変更したらロックファイルも更新する。
