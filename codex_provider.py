import asyncio
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

try:
    import tomllib
except ImportError:
    try:
        import tomli as tomllib
    except ImportError:
        tomllib = None


class CodexError(Exception):
    pass


def codex_path():
    if os.name != "nt":
        return shutil.which("codex")
    executable = shutil.which("codex.exe")
    if executable:
        return executable
    local = os.getenv("LOCALAPPDATA")
    if local:
        folder = Path(local) / "OpenAI" / "Codex" / "bin"
        try:
            candidates = [path for path in folder.glob("*/codex.exe") if path.is_file()]
            if candidates:
                return str(max(candidates, key=lambda path: path.stat().st_mtime))
            direct = folder / "codex.exe"
            if direct.is_file():
                return str(direct)
        except OSError:
            pass
    roaming = os.getenv("APPDATA")
    if roaming:
        vendor = Path(roaming) / "npm" / "node_modules" / "@openai" / "codex" / "node_modules" / "@openai"
        for path in vendor.glob("codex-win32-*/vendor/*/bin/codex.exe"):
            if path.is_file():
                return str(path)
    return None


def codex_config():
    root = Path(os.environ.get("CODEX_HOME") or Path.home() / ".codex")
    path = root / "config.toml"
    if not path.is_file():
        return {}
    if tomllib is None:
        raise CodexError("需要 Python 3.11 或 tomli 才能读取本地 Codex 设置。")
    try:
        with path.open("rb") as file:
            return tomllib.load(file)
    except (ValueError, OSError) as error:
        raise CodexError("无法读取 Codex 配置。请检查 Codex 的 config.toml。") from error


def codex_status():
    executable = codex_path()
    if not executable:
        return {"status": "unavailable", "error": "未找到本地 Codex CLI 或桌面版。"}
    return {"status": "detected", "model": str(codex_config().get("model") or "默认模型")}


codex_slots = asyncio.Semaphore(1)


async def codex_reply(messages):
    executable = codex_path()
    if not executable:
        raise CodexError("未找到本地 Codex CLI 或桌面版。")
    config = codex_config()
    overrides = ['web_search="disabled"']
    for name in config.get("mcp_servers", {}):
        if not re.fullmatch(r"[A-Za-z0-9_-]+", name):
            raise CodexError("Codex 配置包含此版本无法隔离的 MCP 名称。")
        overrides.append("mcp_servers." + name + ".enabled=false")
    prompt = "\n\n".join(turn["role"] + ": " + turn["content"] for turn in messages)
    async with codex_slots:
        with tempfile.TemporaryDirectory(prefix="closerai-codex-") as folder:
            output = Path(folder) / "answer.txt"
            args = [executable, "--ask-for-approval", "never", "--disable", "shell_tool",
                    "--disable", "apps", "--disable", "hooks"]
            for option in overrides:
                args.extend(("-c", option))
            args.extend(("exec", "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral",
                         "--ignore-rules", "--output-last-message", str(output), "-"))
            process = await asyncio.create_subprocess_exec(
                *args, cwd=folder, stdin=asyncio.subprocess.PIPE,
                stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE,
                **({"creationflags": subprocess.CREATE_NO_WINDOW} if os.name == "nt" else {}),
            )
            try:
                _, stderr = await asyncio.wait_for(process.communicate(prompt.encode("utf-8")), 85)
            finally:
                if process.returncode is None:
                    process.kill()
                    await process.wait()
            content = output.read_text(encoding="utf-8").strip() if output.is_file() else ""
            if process.returncode or not content:
                diagnostic = stderr.decode("utf-8", errors="replace")
                if re.search(r"401 Unauthorized|403 Forbidden|not logged in|authentication failed|invalid api key", diagnostic, re.I):
                    raise CodexError("已找到 Codex，但当前模型服务拒绝认证。请检查 Codex 的登录或服务配置。")
                if re.search(r"429|rate limit|quota", diagnostic, re.I):
                    raise CodexError("已找到 Codex，但当前模型服务限流或额度不足。")
                raise CodexError("已找到 Codex，但 CLI 未返回回复。可在 Codex 中检查当前模型服务。")
            return content, str(config.get("model") or "Codex")
