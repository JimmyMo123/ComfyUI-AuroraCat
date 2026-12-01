import base64
import ctypes
from ctypes import wintypes
import os


class Blob(ctypes.Structure):
    _fields_ = [("size", wintypes.DWORD), ("data", ctypes.POINTER(ctypes.c_ubyte))]


def _dpapi(data, decrypt=False):
    buffer = ctypes.create_string_buffer(data, len(data))
    source = Blob(len(data), ctypes.cast(buffer, ctypes.POINTER(ctypes.c_ubyte)))
    result = Blob()
    crypt = ctypes.windll.crypt32
    function = crypt.CryptUnprotectData if decrypt else crypt.CryptProtectData
    if not function(ctypes.byref(source), None, None, None, None, 1, ctypes.byref(result)):
        raise OSError("无法使用当前 Windows 账户保护 API Key。")
    try:
        return ctypes.string_at(result.data, result.size)
    finally:
        ctypes.windll.kernel32.LocalFree(ctypes.cast(result.data, ctypes.c_void_p))


def seal_api_key(key):
    if os.name != "nt":
        return {"api_key": key}
    if not key:
        return {}
    return {"api_key_dpapi": base64.b64encode(_dpapi(key.encode("utf-8"))).decode("ascii")}


def read_api_key(section):
    encrypted = section.get("api_key_dpapi")
    if encrypted and os.name == "nt":
        return _dpapi(base64.b64decode(encrypted, validate=True), decrypt=True).decode("utf-8")
    plain = section.get("api_key")
    return plain.strip() if isinstance(plain, str) else ""
