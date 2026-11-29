"""Who may use the lounge and who moderates it: the server-side feature flag.

`settings().lounge_access` is one of:

- "off" (default): nobody, the owner included;
- "owner": only `lounge_owner_id`;
- "allow-list": the owner and the user ids in `lounge_allow_list`;
- "everyone": any signed-in session, guests included.

Moderation is a single check, `is_lounge_moderator`, so adding moderators later
changes one function. Today only the owner moderates.
"""

from app.auth import Identity
from app.settings import settings


def is_lounge_moderator(actor: Identity) -> bool:
    owner = settings().lounge_owner_id.lower()
    return bool(owner) and actor.id == owner


def lounge_open_to(actor: Identity) -> bool:
    config = settings()
    mode = config.lounge_access
    if mode == "off":
        return False
    if mode == "everyone" or is_lounge_moderator(actor):
        return True
    return mode == "allow-list" and actor.id in {
        value.lower() for value in config.lounge_allow_list
    }
