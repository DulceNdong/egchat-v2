---
inclusion: auto
name: lia-groq-modelos
description: Modelos realmente disponibles en la cuenta Groq de LIA; visión solo con qwen/qwen3.8-27b
---

La cuenta Groq del proyecto (clave solo como env var en Render) expone 11 modelos y **no**
incluye Llama 4: `openai/gpt-oss-120b` (chat), `qwen/qwen3.8-27b` (el único que acepta
`image_url`), whisper-large-v3 y whisper-large-v3-turbo (audio).

**Why:** comprobado el 2026-10-31 con `/v1/models` y una petición real con imagen; gpt-oss-120b
rechaza content arrays («messages[0].content must be a string») y los modelos Llama 4 devuelven
model_not_found.

**How to apply:** `/api/lia/attach` usa `LIA_VISION_MODEL` o, por defecto, `qwen/qwen3.8-27b`,
con fallback a Llama 4 por si vuelven. Si la lectura de imágenes falla en el futuro, revisar
primero la lista de modelos de la cuenta antes de tocar código.
Véase [[render-api-env-vars]].
