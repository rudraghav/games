from collections.abc import Iterator
from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request
from starlette.concurrency import run_in_threadpool

from app.auth import Identity, identity
from app.billing.schemas import CheckoutView, FastReadingsView, VerifyPayment
from app.billing.service import BillingService
from app.db import sessions

router = APIRouter(prefix="/v1/billing")


def service() -> Iterator[BillingService]:
    with sessions()() as session:
        yield BillingService(session)


Actor = Annotated[Identity, Depends(identity)]
Service = Annotated[BillingService, Depends(service)]


@router.get("/tarot-fast", response_model=FastReadingsView)
def fast_readings(actor: Actor, svc: Service) -> FastReadingsView:
    return svc.status(actor)


@router.post("/tarot-fast/checkout", response_model=CheckoutView)
def checkout(actor: Actor, svc: Service) -> CheckoutView:
    return svc.checkout(actor)


@router.post("/tarot-fast/verify", response_model=FastReadingsView)
def verify(data: VerifyPayment, actor: Actor, svc: Service) -> FastReadingsView:
    return svc.verify(actor, data)


@router.post("/razorpay/webhook", status_code=204)
async def razorpay_webhook(
    request: Request, svc: Service,
    x_razorpay_signature: Annotated[str | None, Header()] = None,
    x_razorpay_event_id: Annotated[str | None, Header()] = None,
) -> None:
    # No player session: Razorpay's signature over the exact raw body is the authentication.
    body = await request.body()
    await run_in_threadpool(svc.webhook, body, x_razorpay_signature, x_razorpay_event_id)
