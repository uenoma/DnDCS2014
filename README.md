# Getting Started with Create React App

This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).

## JSONインポート

JSON欄から、このシートのJSONまたは `sample/変換元データ.json` と同じ外部形式を読み込めます。
外部形式では、能力値・技能・セーヴ、HP、装備、呪文などを取り込みます。名称や説明は元の言語のままです。
特徴・特技は、データに説明があれば名前と説明を取り込みます。
画像オブジェクトから画像URLは取得できません。外部データにない項目は空欄になります。
ACや各種ボーナスは基本的な能力値・習熟・装備修正から計算するため、特殊な効果は読み込み後に確認してください。
攻撃欄は装備中の攻撃を最大5件まで取り込みます。呪文がシートの枠数を超える場合はエラーになります。
元データと別のキャラクターシートでHPや経験点などが異なる場合は、元データの値を使用します。

D&D Beyondの公開キャラクターは、次のAPIレスポンスをJSONファイルとして保存し、JSON欄のファイル選択から読み込めます。

`https://character-service.dndbeyond.com/character/v5/character/{ID}?includeCustomItems=true`

`{ID}` はキャラクターIDに置き換えてください。ブラウザーでAPI URLを開き、表示されたJSONを `.json` ファイルとして保存してから読み込みます。キャラクターページのURLを直接読み込む機能ではありません。

## Available Scripts

In the project directory, you can run:

### `npm start`

Runs the app in the development mode.\
Open [http://localhost:3001](http://localhost:3001) to view it in your browser.

The page will reload when you make changes.\
You may also see any lint errors in the console.

### `npm test`

Launches the test runner in the interactive watch mode.\
See the section about [running tests](https://facebook.github.io/create-react-app/docs/running-tests) for more information.

### `npm run build`

Builds the app for production to the `build` folder.\
It correctly bundles React in production mode and optimizes the build for the best performance.

The build is minified and the filenames include the hashes.\
Your app is ready to be deployed!

See the section about [deployment](https://facebook.github.io/create-react-app/docs/deployment) for more information.

### `npm run eject`

**Note: this is a one-way operation. Once you `eject`, you can't go back!**

If you aren't satisfied with the build tool and configuration choices, you can `eject` at any time. This command will remove the single build dependency from your project.

Instead, it will copy all the configuration files and the transitive dependencies (webpack, Babel, ESLint, etc) right into your project so you have full control over them. All of the commands except `eject` will still work, but they will point to the copied scripts so you can tweak them. At this point you're on your own.

You don't have to ever use `eject`. The curated feature set is suitable for small and middle deployments, and you shouldn't feel obligated to use this feature. However we understand that this tool wouldn't be useful if you couldn't customize it when you are ready for it.

## Learn More

You can learn more in the [Create React App documentation](https://facebook.github.io/create-react-app/docs/getting-started).

To learn React, check out the [React documentation](https://reactjs.org/).

### Code Splitting

This section has moved here: [https://facebook.github.io/create-react-app/docs/code-splitting](https://facebook.github.io/create-react-app/docs/code-splitting)

### Analyzing the Bundle Size

This section has moved here: [https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size](https://facebook.github.io/create-react-app/docs/analyzing-the-bundle-size)

### Making a Progressive Web App

This section has moved here: [https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app](https://facebook.github.io/create-react-app/docs/making-a-progressive-web-app)

### Advanced Configuration

This section has moved here: [https://facebook.github.io/create-react-app/docs/advanced-configuration](https://facebook.github.io/create-react-app/docs/advanced-configuration)

### Deployment

This section has moved here: [https://facebook.github.io/create-react-app/docs/deployment](https://facebook.github.io/create-react-app/docs/deployment)

### `npm run build` fails to minify

This section has moved here: [https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify](https://facebook.github.io/create-react-app/docs/troubleshooting#npm-run-build-fails-to-minify)
