import os
from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=("../.env", ".env", "../.env.ai.local", ".env.ai.local"), extra="ignore"
    )
    app_env: str = "development"
    database_url: str = ""
    migration_database_url: str = ""
    supabase_url: str = ""
    app_secret: str = ""
    dev_auth_enabled: bool = False
    gemini_api_key: str = ""
    tarot_model: str = "gemini-4-hydrogen"
    tarot_api_tier: Literal["free", "paid"] = "free"
    tarot_daily_limit: int = 100
    # Groq answers first: in the November 2026 evaluation it was the fastest (about 2s) and
    # tied each portrait to the question most directly. Its free tier allows roughly one
    # reading a minute, so a busy minute falls through to Gemini, then Cloudflare.
    tarot_provider_order: list[Literal["gemini", "groq", "cloudflare"]] = Field(
        default=["groq", "gemini", "cloudflare"], max_length=3,
    )
    groq_api_key: str = ""
    cloudflare_account_id: str = Field(default="", pattern=r"^(?:[0-9a-f]{32})?$")
    cloudflare_api_token: str = ""
    tarot_groq_modes: list[Literal["ordinary", "western", "vedic", "both"]] = Field(
        default=["ordinary", "western", "vedic", "both"],
    )
    tarot_cloudflare_modes: list[Literal["ordinary", "western", "vedic", "both"]] = Field(
        default=["ordinary", "western", "vedic", "both"],
    )
    # The live lounge (`app/lounge`). "off" for everyone until the owner opens it:
    # "owner" admits only `lounge_owner_id`, "allow-list" the owner and the user ids in
    # `lounge_allow_list` (env: a JSON list), "everyone" any signed-in session.
    lounge_access: Literal["off", "owner", "allow-list", "everyone"] = "off"
    lounge_owner_id: str = Field(default="", pattern=r"^(?:[0-9a-f-]{36})?$")
    lounge_allow_list: list[str] = Field(default=[], max_length=500)

    # Optional. A disabled or incomplete provider keeps the party silent.
    party_voice_enabled: bool = False
    # Camera travels on the voice connection. It stays off unless voice is on too.
    party_camera_enabled: bool = False
    # Friends at a party in one Last Local run. It uses the same relay, for data only.
    party_coop_enabled: bool = False
    livekit_url: str = ""
    livekit_api_key: str = Field(default="", repr=False)
    livekit_api_secret: str = Field(default="", repr=False)

    # Alerts to a friend's closed browser. Off until both are set: a P-256 private key as 43
    # base64url characters, and an https page where a push service can find who runs this site.
    push_private_key: str = Field(default="", repr=False, pattern=r"^(?:[A-Za-z0-9_-]{43})?$")
    push_contact: str = Field(default="", pattern=r"^(?:https://[^\s]+)?$")

    def check(self) -> None:
        if not self.database_url or len(self.app_secret) < 32:
            raise RuntimeError("DATABASE_URL and APP_SECRET must be configured.")
        if self.dev_auth_enabled and (self.app_env != "development" or os.environ.get("VERCEL")):
            raise RuntimeError("Development identity is forbidden in hosted environments.")
        if not self.dev_auth_enabled and not self.supabase_url.startswith("https://"):
            raise RuntimeError(
                "A dedicated Supabase project is required for hosted authentication."
            )


@lru_cache
def settings() -> Settings:
    return Settings()
