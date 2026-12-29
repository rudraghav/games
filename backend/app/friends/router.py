from collections.abc import Iterator
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.auth import Identity, identity
from app.db import sessions
from app.friends.schemas import DeviceInput, DeviceRemoval, FriendInput, FriendList
from app.friends.service import FriendService

router = APIRouter(prefix="/v1")


def service() -> Iterator[FriendService]:
    with sessions()() as session:
        yield FriendService(session)


Actor = Annotated[Identity, Depends(identity)]
Service = Annotated[FriendService, Depends(service)]


@router.get("/friends", response_model=FriendList)
def friends(actor: Actor, svc: Service) -> FriendList:
    return svc.friends(actor)


@router.post("/friends", response_model=FriendList)
def ask(data: FriendInput, actor: Actor, svc: Service) -> FriendList:
    return svc.ask(actor, data)


@router.delete("/friends/{user_id}", response_model=FriendList)
def remove(user_id: UUID, actor: Actor, svc: Service) -> FriendList:
    return svc.remove(actor, str(user_id))


@router.put("/alerts", response_model=FriendList)
def turn_on_alerts(data: DeviceInput, actor: Actor, svc: Service) -> FriendList:
    return svc.add_device(actor, data)


@router.post("/alerts/off", response_model=FriendList)
def turn_off_alerts(data: DeviceRemoval, actor: Actor, svc: Service) -> FriendList:
    return svc.remove_device(actor, data)
