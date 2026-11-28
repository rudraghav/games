from app.bots import supports_bots
from app.core.contracts import Engine
from app.games.azul.engine import AzulEngine
from app.games.blackjack.engine import BlackjackEngine
from app.games.bluff.engine import BluffEngine
from app.games.board.checkers import CheckersEngine
from app.games.board.four import FourEngine
from app.games.board.mancala import MancalaEngine
from app.games.board.reversi import ReversiEngine
from app.games.boop.engine import BoopEngine
from app.games.deal.engine import DealEngine
from app.games.flip_seven.engine import FlipSevenEngine
from app.games.gem_market.engine import GemMarketEngine
from app.games.holdem.engine import HoldemEngine
from app.games.housie.engine import HousieEngine
from app.games.liars_dice.engine import LiarsDiceEngine
from app.games.party.engine import PartyEngine
from app.games.quiz_night.engine import QuizNightEngine
from app.games.roulette.engine import RouletteEngine
from app.games.rummy.engine import RummyEngine
from app.games.sea_salt_paper.engine import PaperEngine
from app.games.secret_santa.engine import SecretSantaEngine
from app.games.shithead.engine import ShitheadEngine
from app.games.six_nimmt.engine import SixNimmtEngine
from app.games.skyjo.engine import SkyjoEngine
from app.games.slots.engine import SlotsEngine
from app.games.tarot.engine import TarotEngine
from app.games.teen_patti.engine import TeenPattiEngine
from app.games.the_gang.engine import GangEngine
from app.games.trio.engine import TrioEngine
from app.games.truth_or_dare.engine import TruthOrDareEngine
from app.games.twenty_nine.engine import TwentyNineEngine
from app.games.two_truths.engine import TwoTruthsEngine
from app.games.uno.engine import UnoEngine
from app.games.word_agents.engine import WordAgentsEngine

ALL_ENGINES: list[Engine] = [
    UnoEngine(),
    UnoEngine(True),
    DealEngine(),
    DealEngine(True),
    HoldemEngine(),
    RummyEngine(),
    TeenPattiEngine(),
    BlackjackEngine(),
    RouletteEngine(),
    SlotsEngine(),
    SkyjoEngine(),
    TarotEngine(),
    FourEngine(),
    ReversiEngine(),
    WordAgentsEngine(),
    GemMarketEngine(),
    CheckersEngine(),
    MancalaEngine(),
    FlipSevenEngine(),
    TrioEngine(),
    AzulEngine(),
    PartyEngine('spill-or-chill'),
    PartyEngine('most-likely'),
    PartyEngine('hot-seat'),
    PartyEngine('would-you-rather'),
    GangEngine(),
    SixNimmtEngine(),
    PaperEngine(),
    BoopEngine(),
    ShitheadEngine(),
    SecretSantaEngine(),
    HousieEngine(),
    LiarsDiceEngine(),
    BluffEngine(),
    TruthOrDareEngine(),
    QuizNightEngine(),
    TwentyNineEngine(),
    TwoTruthsEngine(),
]
ENGINES: dict[str, Engine] = {engine.manifest.id: engine for engine in ALL_ENGINES}
for _engine in ALL_ENGINES:
    _engine.manifest.bots_supported = supports_bots(_engine.manifest.id)
