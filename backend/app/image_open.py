# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8-fix1
"""保护 PIL.Image.open，避免第三方库在运行阶段联网安装可选依赖。

Ultralytics 8.4.215 在导入时把 ``PIL.Image.open`` 换成了自己的包装函数
（``ultralytics.utils.patches.image_open``）：一旦调用方打开一张 Pillow 认不出的图片，
包装函数会先执行 ``check_requirements("pi-heif")``（也就是 pip 联网安装），再重试解码。
本站只接受 JPEG/PNG，运行阶段不允许 pip、依赖下载或访问外网，所以：

1. ``pristine_image_open()``：始终拿到没有被改写的原生 ``PIL.Image.open``，
   调用方（``main._decode_image``）用它解码，坏图片照旧抛 ``UnidentifiedImageError``；
2. ``restore_image_open()``：在导入 ultralytics 之后把全局的 ``PIL.Image.open`` 换回原生函数，
   并给包装器补上 "已注册" 标记，这样即使别处还留着包装函数的引用，也只会走原生解码、
   不会再触发安装或 import。缺少 pi-heif 时行为等同于原生 Pillow：抛出 ``UnidentifiedImageError``，
   由接口转成中文 400，而不是 500。
"""

from __future__ import annotations

import sys

from PIL import Image

# 打补丁的模块路径（只有导入 ultralytics 之后才会出现在 sys.modules 里）。
PATCH_MODULE = "ultralytics.utils.patches"
PATCH_FUNCTION = "image_open"


def _patched_module():
    return sys.modules.get(PATCH_MODULE)


def pristine_image_open():
    """返回未被第三方库改写的 PIL.Image.open；没被改写时直接返回当前函数。"""
    opener = Image.open
    module = _patched_module()
    if module is None:
        return opener
    if getattr(module, PATCH_FUNCTION, None) is not opener:
        return opener
    original = getattr(module, "_image_open", None)
    if callable(original) and original is not opener:
        return original
    return opener


def is_patched() -> bool:
    """当前全局 PIL.Image.open 是否是会联网装包的包装函数。"""
    module = _patched_module()
    if module is None:
        return False
    return getattr(module, PATCH_FUNCTION, None) is Image.open


def restore_image_open() -> bool:
    """把全局 PIL.Image.open 换回原生函数，并禁用包装器的自动安装分支。

    返回是否真的做了替换。可以重复调用，重复调用返回 False。
    """
    module = _patched_module()
    if module is None:
        return False
    replaced = False
    if is_patched():
        original = getattr(module, "_image_open", None)
        if callable(original):
            Image.open = original
            replaced = True
    # 包装器里 image_open 看到这个标记就不再尝试 check_requirements/import，
    # 而是直接调用原生函数；即使有人重新贴回包装函数也不会触发安装。
    if hasattr(module, "_pil_plugins_registered"):
        module._pil_plugins_registered = True
    return replaced