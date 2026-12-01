# closerAI Aurora Cat for ComfyUI

Aurora Cat is a desktop pet that lives on the ComfyUI canvas. It follows the node that is currently running, reacts to clicks, and can peek out from the edge of the workspace. You can switch between Aurora Cat and BigFish, a whale-themed character with her own animations.

[Watch the demo on Bilibili](https://www.bilibili.com/video/BV1xq1XzoEhf/)

## Installation

1. Download `ComfyUI-AuroraCat.zip` from [GitHub Releases](https://github.com/JimmyMo123/ComfyUI-AuroraCat/releases/latest).
2. Extract it into `ComfyUI/custom_nodes/`. The plugin directory should be `ComfyUI/custom_nodes/closerAI-AuroraCat/`.
3. Restart ComfyUI and refresh your browser. Look for the pet in the lower-left corner of the canvas and the sparkles icon in the left sidebar.

The sidebar has pet controls above the Agent chat. Use the controls to change characters and size, enable node following or edge docking, and open the actions menu. Click the sidebar icon again to hide the panel and pet. You can also search for `closerAI` in the node menu and add the Aurora Cat control node. The extension uses ComfyUI's built-in frontend and execution APIs and requires no additional Python or JavaScript dependencies.

## Desktop pet

- Click the pet's head, nose, chin, or tail for different reactions. Right-click the pet or use its ellipsis button to open the actions menu. The menu stays open while you try actions. Use the close button when you're done.
- Drag the pet to the left or right edge of the canvas and release it to dock. Click the part of the character that peeks out to bring it back.
- Aurora Cat stretches, yawns, grooms its paws, and curls up when idle. BigFish can tidy her hair, reach for a light, and nap by her keyboard. Click her keyboard or mouse to trigger its animation.
- During a run, the pet jumps to the active node and returns to its usual spot when that node leaves the view. It collects a star when a workflow succeeds. If a run fails, click the status below the pet to see the node and error details.

The pet's position and star count are stored in your browser. You can also enable keyboard and mouse reactions in the closerAI settings. This option is off by default.

### Customize BigFish

- In the closerAI section of ComfyUI Settings, adjust the pet size, BigFish's motion intensity, and the splash and heart effects.
- To replace her artwork, use four transparent 224 × 278 WebP images in `web/assets/dafeiyu/`. Keep the head, eyes, and waist in the same positions. Changes to her silhouette may require adjustments to the eye outlines and body anchors in `web/kurocat-dafeiyu.js`.
- To change the keyboard or mouse placement, typing rhythm, or workflow reactions, edit `web/aurora-dafeiyu.js`. It maps ComfyUI events and pointer input to the character's renderer.

## Workflow Agent

Open the Agent from the sidebar, the pet's ✦ button, or the Aurora Cat control node. The quick actions can report execution progress, explain the current workflow, show the last execution error, or offer to queue the current workflow. Responses can include buttons that locate nodes on the canvas.

Use the gear button in the Agent header to configure the connection and execution mode. Automatic discovery checks Hermes, Ollama, a configured API, and local Codex in that order. The built-in workflow queries are available before you connect a model.

### Connect a model

- **Third-party API**. Open ComfyUI from a local address on the machine where it runs. In Agent Settings, expand the third-party API form and enter the Base URL, model ID, and API key for an OpenAI Chat Completions-compatible service. Windows encrypts saved keys for the current user account. You can also set `AURORACAT_API_BASE_URL`, `AURORACAT_API_KEY`, and `AURORACAT_API_MODEL` in ComfyUI's environment.
- **Local Codex**. Select Codex as the connection. The extension looks for the CLI on PATH and in common Windows installation locations, then uses your existing Codex configuration. A detected CLI is marked as available. The status updates after it returns a response.
- **Hermes**. Start the Hermes API server. The default address is `http://127.0.0.1:8642/v1`. Supply the Hermes gateway key through `hermes.api_key` or `AURORACAT_HERMES_API_KEY`. To use a different local address, set `hermes.base_url` or `AURORACAT_HERMES_BASE_URL`.
- **Ollama**. Start Ollama and install a chat model. You can specify the model in the closerAI settings or use the first local chat model the extension discovers.

Use the connection check in Agent Settings after changing a provider configuration. When you use an API provider, the request may include your question, recent chat history, workflow nodes and connections, execution errors, and selected node settings.

### Build and repair workflows

With a model connected, try asking the Agent to build a workflow that creates and saves a solid-color 512 × 512 image. In the default preview mode, review the proposed nodes, settings, and connections before applying the changes or applying and running them. Automatic mode can apply and run explicit build or repair requests. If validation or execution fails, the Agent can attempt one repair and rerun. You can undo the Agent's changes from the chat while the canvas still matches the version it applied.

## Support the project

If you enjoy using Aurora Cat, you can make a voluntary donation. Scan a QR code with Alipay or WeChat Pay.

| Alipay | WeChat Pay |
| --- | --- |
| [<img src="docs/support/alipay.png" alt="Alipay donation QR code" width="200">](docs/support/alipay.png) | [<img src="docs/support/wechat-pay.png" alt="WeChat Pay donation QR code" width="200">](docs/support/wechat-pay.png) |

## License and credits

The original closerAI Aurora Cat code is licensed under [GNU GPL v3.0](LICENSE).

KuroCat inspired the Canvas rendering, touch interactions, and idle behavior. The BigFish renderer adapts KuroCat's `dafeiyuRenderer.ts` and retains its MIT notice. [Upstream renderer](https://github.com/qianyiai/KuroCat/blob/14d04e0bd1b74aadb44ed316d3f1411fef287e5f/src/dafeiyuRenderer.ts) · [Adapted renderer and MIT notice](web/kurocat-dafeiyu.js)

The four BigFish sprites come from PC2005-cloud / dsh-pet via KuroCat's MIT-licensed asset directory. [Sprite license and attribution](web/assets/dafeiyu/LICENSE-MIT.txt)
