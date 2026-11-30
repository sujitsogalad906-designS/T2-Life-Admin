import requests
from urllib.parse import quote
from flask import current_app


def storage_is_configured():
    return bool(
        current_app.config.get("SUPABASE_URL")
        and current_app.config.get("SUPABASE_SERVICE_ROLE_KEY")
    )


def _headers():
    key = current_app.config["SUPABASE_SERVICE_ROLE_KEY"]
    return {
        "apikey": key,
        "Authorization": f"Bearer {key}",
    }


def _object_url(key):
    base_url = current_app.config["SUPABASE_URL"]
    bucket = quote(current_app.config["SUPABASE_BUCKET"], safe="")
    object_path = quote(key, safe="/")
    return f"{base_url}/storage/v1/object/{bucket}/{object_path}"


def upload_object(key, file_bytes, content_type):
    headers = _headers()
    headers["Content-Type"] = content_type or "application/octet-stream"
    headers["x-upsert"] = "false"

    response = requests.post(
        _object_url(key),
        headers=headers,
        data=file_bytes,
        timeout=60,
    )
    response.raise_for_status()


def download_object(key):
    response = requests.get(
        _object_url(key),
        headers=_headers(),
        timeout=60,
    )
    response.raise_for_status()
    return response.content


def delete_object(key):
    bucket = quote(current_app.config["SUPABASE_BUCKET"], safe="")
    url = (
        f"{current_app.config['SUPABASE_URL']}"
        f"/storage/v1/object/{bucket}"
    )

    response = requests.delete(
        url,
        headers={
            **_headers(),
            "Content-Type": "application/json",
        },
        json={"prefixes": [key]},
        timeout=60,
    )
    response.raise_for_status()

