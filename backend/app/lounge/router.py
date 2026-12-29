from collections.abc import Iterator
from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response

from app.auth import Identity, identity
from app.db import sessions
from app.lounge.schemas import (
    BlockInput,
    BlockList,
    CheerInput,
    EnterInput,
    GuestbookEntryView,
    GuestbookInput,
    GuestbookView,
    ListingInput,
    ListingView,
    PeopleList,
    ReportInput,
    ReportList,
    ReportReceipt,
    SayInput,
    SayView,
    StartedTableView,
    TableList,
    TicketView,
    WatchingInput,
    ZoneBanInput,
    ZoneBanList,
    ZoneBanView,
    ZoneKickView,
    ZoneList,
    ZoneMemberInput,
)
from app.lounge.service import LoungeService
from app.rooms.schemas import CreateRoom, ScreenView

router = APIRouter(prefix="/v1")


def service() -> Iterator[LoungeService]:
    with sessions()() as session:
        yield LoungeService(session)


Actor = Annotated[Identity, Depends(identity)]
Service = Annotated[LoungeService, Depends(service)]


@router.get("/lounge/zones", response_model=ZoneList)
def zones(actor: Actor, svc: Service) -> ZoneList:
    return svc.zones(actor)


@router.post("/lounge/zones/{zone}/enter", response_model=TicketView)
def enter(zone: str, actor: Actor, svc: Service, data: EnterInput | None = None) -> TicketView:
    """A ticket to the zone. `day`, the visitor's own date, counts the visit for the guestbook."""
    return svc.enter(actor, zone, data.day if data else None)


@router.post("/lounge/zones/{zone}/renew", response_model=TicketView)
def renew(zone: str, actor: Actor, svc: Service) -> TicketView:
    return svc.renew(actor, zone)


@router.post("/lounge/zones/{zone}/leave", status_code=204)
def leave(zone: str, actor: Actor, svc: Service) -> Response:
    svc.leave(actor, zone)
    return Response(status_code=204)


@router.get("/lounge/zones/{zone}/people", response_model=PeopleList)
def people(zone: str, actor: Actor, svc: Service) -> PeopleList:
    return svc.people(actor, zone)


@router.post("/lounge/zones/{zone}/say", response_model=SayView)
def say(zone: str, data: SayInput, actor: Actor, svc: Service) -> SayView:
    return svc.say(actor, zone, data)


@router.get("/lounge/zones/{zone}/guestbook", response_model=GuestbookView)
def guestbook(zone: str, actor: Actor, svc: Service, today: date | None = None) -> GuestbookView:
    """How many people came on each of the last seven days, and the newest signed lines."""
    return svc.guestbook(actor, zone, today)


@router.put("/lounge/zones/{zone}/guestbook", response_model=GuestbookEntryView)
def sign(zone: str, data: GuestbookInput, actor: Actor, svc: Service) -> GuestbookEntryView:
    """Sign the guestbook for your own day; signing again that day replaces your line."""
    return svc.sign(actor, zone, data)


@router.delete("/lounge/zones/{zone}/guestbook/{entry_id}", status_code=204)
def unsign(zone: str, entry_id: str, actor: Actor, svc: Service) -> Response:
    """Remove your own line, or any line as a lounge moderator."""
    svc.unsign(actor, zone, entry_id)
    return Response(status_code=204)


@router.get("/lounge/zones/{zone}/tables", response_model=TableList)
def tables(zone: str, actor: Actor, svc: Service) -> TableList:
    return svc.tables(actor, zone)


@router.post("/lounge/zones/{zone}/kick", response_model=ZoneKickView)
def kick(zone: str, data: ZoneMemberInput, actor: Actor, svc: Service) -> ZoneKickView:
    return svc.kick(actor, zone, data)


@router.post("/lounge/zones/{zone}/bans", response_model=ZoneBanView)
def ban(zone: str, data: ZoneBanInput, actor: Actor, svc: Service) -> ZoneBanView:
    return svc.ban(actor, zone, data)


@router.delete("/lounge/photos/{user_id}", status_code=204)
def remove_photo(user_id: UUID, actor: Actor, svc: Service) -> Response:
    """A moderator takes down someone's photo."""
    svc.remove_photo_of(actor, str(user_id))
    return Response(status_code=204)


@router.get("/lounge/zones/{zone}/bans", response_model=ZoneBanList)
def zone_bans(zone: str, actor: Actor, svc: Service) -> ZoneBanList:
    return svc.zone_bans(actor, zone)


@router.delete("/lounge/zones/{zone}/bans/{user_id}", status_code=204)
def unban(zone: str, user_id: str, actor: Actor, svc: Service) -> Response:
    svc.unban(actor, zone, user_id)
    return Response(status_code=204)


@router.post("/rooms/{room_id}/listing", response_model=ListingView)
def listing(room_id: str, data: ListingInput, actor: Actor, svc: Service) -> ListingView:
    return svc.set_listing(actor, room_id, data.listed)


@router.post("/rooms/{room_id}/watching", response_model=ListingView)
def watching(room_id: str, data: WatchingInput, actor: Actor, svc: Service) -> ListingView:
    """The host's "Allow watching": may people in the lounge watch this table?"""
    return svc.set_watching(actor, room_id, data.allowed)


@router.post(
    "/lounge/zones/{zone}/tables/{table}/start", response_model=StartedTableView, status_code=201
)
def start_table(
    zone: str, table: str, data: CreateRoom, actor: Actor, svc: Service
) -> StartedTableView:
    """Create a room at a free table and list it there."""
    return svc.start_table(actor, zone, table, data)


@router.get("/lounge/zones/{zone}/tables/{table}/screen", response_model=ScreenView)
def table_screen(zone: str, table: str, actor: Actor, svc: Service) -> ScreenView:
    """The public view of the room at a table: no hands, no controls."""
    return svc.table_screen(actor, zone, table)


@router.post("/lounge/zones/{zone}/tables/{table}/cheers", status_code=204)
def cheer(zone: str, table: str, data: CheerInput, actor: Actor, svc: Service) -> Response:
    """Cheer from the rail: the players see the emoji rise over their table."""
    svc.cheer(actor, zone, table, data)
    return Response(status_code=204)


@router.get("/lounge/blocks", response_model=BlockList)
def blocks(actor: Actor, svc: Service) -> BlockList:
    return svc.blocks(actor)


@router.post("/lounge/blocks", response_model=BlockList)
def block(data: BlockInput, actor: Actor, svc: Service) -> BlockList:
    return svc.block(actor, data)


@router.delete("/lounge/blocks/{user_id}", response_model=BlockList)
def unblock(user_id: str, actor: Actor, svc: Service) -> BlockList:
    return svc.unblock(actor, user_id)


@router.post("/lounge/reports", response_model=ReportReceipt, status_code=201)
def report(data: ReportInput, actor: Actor, svc: Service) -> ReportReceipt:
    return svc.report(actor, data)


@router.get("/lounge/reports", response_model=ReportList)
def reports(actor: Actor, svc: Service) -> ReportList:
    return svc.reports(actor)
