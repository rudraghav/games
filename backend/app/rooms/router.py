from collections.abc import Iterator
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.astrology.models import (
    AstrologyPlaces,
    AstrologyPlaceSearch,
    AstrologyPreview,
    AstrologyPreviewInput,
)
from app.auth import Identity, identity
from app.core.contracts import GameView
from app.db import sessions
from app.games.tarot.reading import ReadingInput, ReadingView
from app.games.tarot.style import ReadingStyle
from app.rooms.schemas import (
    AddBots,
    ChatInput,
    CosmeticsInput,
    Countdown,
    CreateRoom,
    DriveBots,
    HouseAction,
    HouseTableView,
    InviteCard,
    JoinRoom,
    MeView,
    Move,
    OwnProfileView,
    PartyArrival,
    PartyCircleAction,
    PartyCircleView,
    PartyDeck,
    PartyEntryReview,
    PartyFriends,
    PartyFriendsView,
    PartyKeepsake,
    PartyPulse,
    PartyQuestionAction,
    PartyQuestionView,
    PartyRecordChoice,
    PartyRunAction,
    PartyRunGrant,
    PartySettings,
    PartyTableOpen,
    PartyTableVisit,
    PartyView,
    PartyVoiceGrant,
    PartyVoiceJoin,
    PartyVoiceLeave,
    PhotoInput,
    PhotoList,
    PhotoRequest,
    PlayerSearch,
    ProfileInput,
    ProgressView,
    QuickPlay,
    Ready,
    RoomBanList,
    RoomInviteInput,
    RoomLookup,
    RoomSettings,
    RoomView,
    SantaLinks,
    SantaReveal,
    SavedReadingView,
    ScreenView,
    UpdateBot,
    UsernameInput,
)
from app.rooms.service import RoomService

router = APIRouter(prefix="/v1")


def service() -> Iterator[RoomService]:
    with sessions()() as session:
        yield RoomService(session)


Actor = Annotated[Identity, Depends(identity)]
Service = Annotated[RoomService, Depends(service)]


@router.get("/me", response_model=MeView)
def me(actor: Actor, svc: Service) -> MeView:
    return svc.me(actor)


@router.put("/profile", response_model=OwnProfileView)
def profile(data: ProfileInput, actor: Actor, svc: Service) -> OwnProfileView:
    return svc.profile(actor, data)


@router.put("/profile/photo", response_model=OwnProfileView)
def set_photo(data: PhotoInput, actor: Actor, svc: Service) -> OwnProfileView:
    return svc.set_photo(actor, data)


@router.delete("/profile/photo", response_model=OwnProfileView)
def remove_photo(actor: Actor, svc: Service) -> OwnProfileView:
    return svc.remove_photo(actor)


@router.post("/photos", response_model=PhotoList)
def photos(data: PhotoRequest, actor: Actor, svc: Service) -> PhotoList:
    """The photos of people the reader can see, a few at a time."""
    return svc.photos(actor, data)


@router.put("/profile/username", response_model=OwnProfileView)
def set_username(data: UsernameInput, actor: Actor, svc: Service) -> OwnProfileView:
    return svc.set_username(actor, data.username)


@router.delete("/profile/username", response_model=OwnProfileView)
def clear_username(actor: Actor, svc: Service) -> OwnProfileView:
    return svc.set_username(actor, None)


@router.get("/progress", response_model=ProgressView)
def progress(
    actor: Actor, svc: Service,
    # Minutes east of UTC, so a streak follows the player's own midnight.
    tz_offset: Annotated[int, Query(ge=-720, le=840)] = 0,
) -> ProgressView:
    return svc.progress(actor, tz_offset)


@router.post("/rewards/{reward_id}/redeem", response_model=ProgressView)
def redeem_reward(
    reward_id: str, actor: Actor, svc: Service,
    tz_offset: Annotated[int, Query(ge=-720, le=840)] = 0,
) -> ProgressView:
    return svc.redeem_reward(actor, reward_id, tz_offset)


@router.put("/profile/cosmetics", response_model=ProgressView)
def wear(
    data: CosmeticsInput, actor: Actor, svc: Service,
    tz_offset: Annotated[int, Query(ge=-720, le=840)] = 0,
) -> ProgressView:
    return svc.wear(actor, data, tz_offset)


@router.get("/players/search", response_model=PlayerSearch)
def search_players(
    actor: Actor, svc: Service, q: Annotated[str, Query(min_length=2, max_length=21)]
) -> PlayerSearch:
    return svc.search_players(actor, q)


@router.post("/invitations/{room_id}/accept", response_model=RoomView)
def accept_invitation(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.accept_invitation(actor, room_id)


@router.delete("/invitations/{room_id}", response_model=MeView)
def decline_invitation(room_id: str, actor: Actor, svc: Service) -> MeView:
    return svc.decline_invitation(actor, room_id)


@router.post("/rooms", response_model=RoomView, status_code=201)
def create(data: CreateRoom, actor: Actor, svc: Service) -> RoomView:
    return svc.create(actor, data)


@router.post("/games/{game_id}/play", response_model=RoomView)
def quick_play(game_id: str, data: QuickPlay, actor: Actor, svc: Service) -> RoomView:
    return svc.quick_play(actor, game_id, data)


@router.post("/rooms/join", response_model=RoomView)
def join(data: JoinRoom, actor: Actor, svc: Service) -> RoomView:
    return svc.join(actor, data)


@router.post("/rooms/party/requests", status_code=204)
def request_party_entry(data: JoinRoom, actor: Actor, svc: Service) -> None:
    svc.request_party_entry(actor, data)


@router.post("/rooms/{room_id}/party/requests", response_model=RoomView)
def review_party_entry(
    room_id: UUID, data: PartyEntryReview, actor: Actor, svc: Service,
) -> RoomView:
    return svc.review_party_entry(actor, str(room_id), data)


@router.put("/rooms/{room_id}/party", response_model=RoomView)
def set_party(room_id: str, data: PartySettings, actor: Actor, svc: Service) -> RoomView:
    return svc.set_party(actor, room_id, data)


@router.post("/rooms/{room_id}/party/tables", response_model=RoomView, status_code=201)
def open_party_table(
    room_id: UUID, data: PartyTableOpen, actor: Actor, svc: Service,
) -> RoomView:
    return svc.open_party_table(actor, str(room_id), data)


@router.post("/rooms/{room_id}/party/tables/{table_id}/join", response_model=RoomView)
def join_party_table(
    room_id: UUID, table_id: UUID, data: PartyTableVisit, actor: Actor, svc: Service,
) -> RoomView:
    return svc.join_party_table(actor, str(room_id), str(table_id), data)


@router.post("/rooms/{room_id}/party/tables/{table_id}/close", status_code=204)
def close_party_table(
    room_id: UUID, table_id: UUID, data: PartyTableVisit, actor: Actor, svc: Service,
) -> None:
    svc.close_party_table(actor, str(room_id), str(table_id), data)


@router.post("/rooms/{room_id}/party/pulse", response_model=PartyView)
def party_pulse(room_id: str, data: PartyPulse, actor: Actor, svc: Service) -> PartyView:
    return svc.party_pulse(actor, room_id, data)


@router.post("/rooms/{room_id}/party/enter", status_code=204)
def enter_party_space(
    room_id: UUID, data: PartyArrival, actor: Actor, svc: Service,
) -> None:
    svc.enter_party_space(actor, str(room_id), data)


@router.get("/rooms/{room_id}/party/friends", response_model=PartyFriendsView)
def party_friends(room_id: UUID, actor: Actor, svc: Service) -> PartyFriendsView:
    return svc.party_friends(actor, str(room_id))


@router.post("/rooms/{room_id}/party/friends", response_model=PartyFriendsView)
def invite_party_friends(
    room_id: UUID, data: PartyFriends, actor: Actor, svc: Service,
) -> PartyFriendsView:
    return svc.invite_party_friends(actor, str(room_id), data)


@router.post("/rooms/{room_id}/party/house", response_model=HouseTableView | None)
def play_house_table(
    room_id: UUID, data: HouseAction, actor: Actor, svc: Service,
) -> HouseTableView | None:
    return svc.play_house_table(actor, str(room_id), data)


@router.post("/rooms/{room_id}/party/run", response_model=PartyRunGrant | None)
def party_run(
    room_id: UUID, data: PartyRunAction, actor: Actor, svc: Service,
) -> PartyRunGrant | None:
    return svc.party_run(actor, str(room_id), data)


@router.put("/rooms/{room_id}/party/record", response_model=PartyDeck)
def choose_party_record(
    room_id: UUID, data: PartyRecordChoice, actor: Actor, svc: Service,
) -> PartyDeck:
    return svc.choose_party_record(actor, str(room_id), data)


@router.post("/rooms/{room_id}/party/question", response_model=PartyQuestionView)
def party_question(
    room_id: UUID, data: PartyQuestionAction, actor: Actor, svc: Service,
) -> PartyQuestionView:
    return svc.party_question(actor, str(room_id), data)


@router.get("/rooms/{room_id}/party/keepsake", response_model=PartyKeepsake)
def party_keepsake(room_id: UUID, actor: Actor, svc: Service) -> PartyKeepsake:
    return svc.party_keepsake(actor, str(room_id))


@router.post("/rooms/{room_id}/party/circle", response_model=PartyCircleView)
def party_circle(
    room_id: UUID, data: PartyCircleAction, actor: Actor, svc: Service,
) -> PartyCircleView:
    return svc.party_circle(actor, str(room_id), data)


@router.post("/rooms/{room_id}/party/voice", response_model=PartyVoiceGrant)
def join_party_voice(
    room_id: str, data: PartyVoiceJoin, actor: Actor, svc: Service,
) -> PartyVoiceGrant:
    return svc.join_party_voice(actor, room_id, data)


@router.post("/rooms/{room_id}/party/voice/leave", status_code=204)
def leave_party_voice(room_id: str, data: PartyVoiceLeave, actor: Actor, svc: Service) -> None:
    svc.leave_party_voice(actor, room_id, data)


@router.get("/invites/{token}/card", response_model=InviteCard)
def invite_card(token: str, svc: Service) -> InviteCard:
    """A secret invite link's preview card. Nobody signs in: only the web server asks, for a
    chat app's link fetcher (the browser proxy does not pass this route on)."""
    return svc.invite_card(token)


@router.get("/rooms/lookup/{invite}", response_model=RoomLookup)
def lookup(invite: str, actor: Actor, svc: Service) -> RoomLookup:
    return svc.lookup(actor, invite)


@router.get("/rooms/{room_id}", response_model=RoomView)
def get(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.get(actor, room_id)


@router.get("/rooms/{room_id}/screen", response_model=ScreenView)
def screen(room_id: str, actor: Actor, svc: Service) -> ScreenView:
    """The room for a shared screen: public state only, for members."""
    return svc.screen(actor, room_id)


@router.post("/rooms/{room_id}/heartbeat", response_model=RoomView)
def heartbeat(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.heartbeat(actor, room_id)


@router.get("/rooms/{room_id}/reading", response_model=ReadingView)
def reading(room_id: str, actor: Actor, svc: Service) -> ReadingView:
    return svc.reading(actor, room_id)


@router.get("/readings/{match_id}", response_model=SavedReadingView)
def saved_reading(match_id: UUID, actor: Actor, svc: Service, style: ReadingStyle | None = None) -> SavedReadingView:
    return svc.saved_reading(actor, str(match_id), style=style)


@router.get("/chance-sessions/{match_id}", response_model=GameView)
def saved_chance_session(match_id: UUID, actor: Actor, svc: Service) -> GameView:
    return svc.saved_chance_session(actor, str(match_id))


@router.post("/rooms/{room_id}/reading", response_model=ReadingView)
def generate(room_id: str, data: ReadingInput, actor: Actor, svc: Service) -> ReadingView:
    return svc.reading(actor, room_id, data)


@router.post("/rooms/{room_id}/astrology/places", response_model=AstrologyPlaces)
def astrology_places(
    room_id: str, data: AstrologyPlaceSearch, actor: Actor, svc: Service
) -> AstrologyPlaces:
    return svc.astrology_places(actor, room_id, data)


@router.post("/rooms/{room_id}/astrology/chart", response_model=AstrologyPreview)
def astrology_chart(
    room_id: str, data: AstrologyPreviewInput, actor: Actor, svc: Service
) -> AstrologyPreview:
    return svc.astrology_preview(actor, room_id, data)


@router.get("/rooms/{room_id}/secret-santa/links", response_model=SantaLinks)
def santa_links(room_id: str, actor: Actor, svc: Service) -> SantaLinks:
    return svc.santa_links(actor, room_id)


@router.get("/secret-santa/{token}", response_model=SantaReveal)
def santa_reveal(token: str, actor: Actor, svc: Service) -> SantaReveal:
    return svc.santa_reveal(actor, token)


@router.put("/rooms/{room_id}/ready", response_model=RoomView)
def ready(room_id: str, data: Ready, actor: Actor, svc: Service) -> RoomView:
    return svc.ready(actor, room_id, data.ready)


@router.post("/rooms/{room_id}/adult-confirmation", response_model=RoomView)
def confirm_adult(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.confirm_adult(actor, room_id)


@router.put("/rooms/{room_id}/settings", response_model=RoomView)
def configure(room_id: str, data: RoomSettings, actor: Actor, svc: Service) -> RoomView:
    return svc.configure(actor, room_id, data)


@router.post("/rooms/{room_id}/countdown", response_model=RoomView)
def countdown(room_id: str, data: Countdown, actor: Actor, svc: Service) -> RoomView:
    return svc.countdown(actor, room_id, data.cancel)


@router.post("/rooms/{room_id}/start", response_model=RoomView)
def start(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.start(actor, room_id)


@router.post("/rooms/{room_id}/actions", response_model=RoomView)
def move(room_id: str, data: Move, actor: Actor, svc: Service) -> RoomView:
    return svc.move(actor, room_id, data)


@router.post("/rooms/{room_id}/bots", response_model=RoomView)
def add_bots(room_id: str, data: AddBots, actor: Actor, svc: Service) -> RoomView:
    return svc.add_bots(actor, room_id, data)


@router.patch("/rooms/{room_id}/bots/{bot_id}", response_model=RoomView)
def update_bot(
    room_id: str, bot_id: str, data: UpdateBot, actor: Actor, svc: Service
) -> RoomView:
    return svc.update_bot(actor, room_id, bot_id, data)


@router.post("/rooms/{room_id}/invites", response_model=RoomView)
def invite_player(room_id: str, data: RoomInviteInput, actor: Actor, svc: Service) -> RoomView:
    return svc.invite_player(actor, room_id, data.username)


@router.delete("/rooms/{room_id}/invites/{username}", response_model=RoomView)
def cancel_invite(room_id: str, username: str, actor: Actor, svc: Service) -> RoomView:
    return svc.cancel_invite(actor, room_id, username)


@router.post("/rooms/{room_id}/bots/drive", response_model=RoomView)
def drive_bots(room_id: str, data: DriveBots, actor: Actor, svc: Service) -> RoomView:
    return svc.drive_bots(actor, room_id, data)


@router.post("/rooms/{room_id}/chat", response_model=RoomView)
def chat(room_id: str, data: ChatInput, actor: Actor, svc: Service) -> RoomView:
    return svc.chat(actor, room_id, data)


@router.post("/rooms/{room_id}/claim-host", response_model=RoomView)
def claim(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.manage(actor, room_id, "claim")


@router.post("/rooms/{room_id}/invite", response_model=RoomView)
def rotate_invite(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.manage(actor, room_id, "invite")


@router.post("/rooms/{room_id}/abandon", response_model=RoomView)
def abandon(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.manage(actor, room_id, "abandon")


@router.post("/rooms/{room_id}/leave", response_model=RoomView)
def leave(room_id: str, actor: Actor, svc: Service) -> RoomView:
    return svc.manage(actor, room_id, "leave")


@router.delete("/rooms/{room_id}/members/{user_id}", response_model=RoomView)
def kick(
    room_id: str, user_id: str, actor: Actor, svc: Service,
    # Also keep them out of this room by every door until it closes.
    ban: bool = False,
) -> RoomView:
    return svc.remove_member(actor, room_id, user_id, ban)


@router.get("/rooms/{room_id}/bans", response_model=RoomBanList)
def bans(room_id: str, actor: Actor, svc: Service) -> RoomBanList:
    return svc.bans(actor, room_id)


@router.delete("/rooms/{room_id}/bans/{user_id}", response_model=RoomBanList)
def unban(room_id: str, user_id: str, actor: Actor, svc: Service) -> RoomBanList:
    return svc.unban(actor, room_id, user_id)
