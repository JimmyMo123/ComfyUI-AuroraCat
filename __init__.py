from . import agent_endpoint


class CloserAIAuroraCat:
    """Add the desktop pet's controls to the workflow canvas."""

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {}}

    RETURN_TYPES = ()
    FUNCTION = "control"
    CATEGORY = "closerAI/桌宠"
    DESCRIPTION = "控制极光猫的显示、节点跟随和动作。可打开工作流 Agent。"

    def control(self):
        return ()


WEB_DIRECTORY = "./web"
NODE_CLASS_MAPPINGS = {"CloserAIAuroraCat": CloserAIAuroraCat}
NODE_DISPLAY_NAME_MAPPINGS = {"CloserAIAuroraCat": "closerAI 极光猫"}

__all__ = ["WEB_DIRECTORY", "NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS"]
