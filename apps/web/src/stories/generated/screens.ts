import type { components } from "@games/api-client/wire";
export const screens = [
  {
    "label": "Uno · minimum seats",
    "screen": {
      "id": "e2c8da5f-ab48-5903-94a9-51d5682ee887",
      "name": "Living room",
      "code": "482913",
      "game_id": "uno",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "0cc7a8bb-187d-5d01-95b6-53ea7efa1119",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "uno",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": {
          "id": "blue:draw2:1",
          "label": "Blue +2",
          "color": "blue",
          "subtitle": "UNO",
          "value": "+2",
          "suit": "",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 90,
        "pot": 0,
        "message": "Match Blue or +2, or draw a card.",
        "actions": [],
        "winners": [],
        "detail": {
          "color": "blue",
          "penalty": 0,
          "direction": 1,
          "pending_kind": null,
          "next_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "elimination_limit": null,
          "stacking": false,
          "stack_floor": 0,
          "missing_turn": [],
          "last_event": {
            "type": "draw",
            "actor": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "kind": "penalty",
            "color": null,
            "from_color": null,
            "target": null,
            "outcome": null,
            "discarded": 0,
            "skipped": [],
            "drew": {
              "a90ad487-497e-590b-9a11-fe09c15b89b2": 2
            },
            "eliminated": [],
            "missed": []
          },
          "you_drew": [],
          "out": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Uno · maximum seats",
    "screen": {
      "id": "4d9b4471-33a5-5aaa-b164-4d83b3d8a17b",
      "name": "Living room",
      "code": "482913",
      "game_id": "uno",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 10,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "0cc7a8bb-187d-5d01-95b6-53ea7efa1119",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "uno",
        "phase": "playing",
        "current_player": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 11,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": {
          "id": "yellow:8:1",
          "label": "Yellow 8",
          "color": "yellow",
          "subtitle": "UNO",
          "value": "8",
          "suit": "",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 29,
        "pot": 0,
        "message": "Match Yellow or 8, or draw a card.",
        "actions": [],
        "winners": [],
        "detail": {
          "color": "yellow",
          "penalty": 0,
          "direction": 1,
          "pending_kind": null,
          "next_player": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "elimination_limit": null,
          "stacking": false,
          "stack_floor": 0,
          "missing_turn": [],
          "last_event": {
            "type": "play",
            "actor": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "kind": "8",
            "color": "yellow",
            "from_color": "yellow",
            "target": "",
            "outcome": null,
            "discarded": 0,
            "skipped": [],
            "drew": {},
            "eliminated": [],
            "missed": []
          },
          "you_drew": [],
          "out": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Uno No Mercy · minimum seats",
    "screen": {
      "id": "0dcfc2a7-2d75-5ab1-b994-5696684b87fa",
      "name": "Living room",
      "code": "482913",
      "game_id": "uno-no-mercy",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "475df877-4f50-584b-a4ef-16406a554517",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "uno-no-mercy",
        "phase": "playing",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 11,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": {
          "id": "green:reverse:0",
          "label": "Green Reverse",
          "color": "green",
          "subtitle": "UNO",
          "value": "Reverse",
          "suit": "",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 146,
        "pot": 0,
        "message": "Match Green or Reverse, or draw until you can.",
        "actions": [],
        "winners": [],
        "detail": {
          "color": "green",
          "penalty": 0,
          "direction": -1,
          "pending_kind": null,
          "next_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "elimination_limit": 25,
          "stacking": true,
          "stack_floor": 0,
          "missing_turn": [],
          "last_event": {
            "type": "play",
            "actor": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "kind": "reverse",
            "color": "green",
            "from_color": "green",
            "target": "",
            "outcome": null,
            "discarded": 0,
            "skipped": [
              "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958"
            ],
            "drew": {},
            "eliminated": [],
            "missed": []
          },
          "you_drew": [],
          "out": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Uno No Mercy · maximum seats",
    "screen": {
      "id": "35a0baa9-6cbe-5ea7-8163-3330660a051a",
      "name": "Living room",
      "code": "482913",
      "game_id": "uno-no-mercy",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "475df877-4f50-584b-a4ef-16406a554517",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "uno-no-mercy",
        "phase": "playing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": {
          "id": "wild:wild10:7",
          "label": "Wild +10",
          "color": "wild",
          "subtitle": "UNO",
          "value": "+10",
          "suit": "",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 124,
        "pot": 0,
        "message": "Stack a +10, or draw 14. Drawing passes your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "color": "red",
          "penalty": 14,
          "direction": -1,
          "pending_kind": null,
          "next_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "elimination_limit": 25,
          "stacking": true,
          "stack_floor": 10,
          "missing_turn": [],
          "last_event": {
            "type": "play",
            "actor": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "kind": "wild10",
            "color": "red",
            "from_color": "blue",
            "target": "",
            "outcome": null,
            "discarded": 0,
            "skipped": [],
            "drew": {},
            "eliminated": [],
            "missed": []
          },
          "you_drew": [],
          "out": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Monopoly Deal · minimum seats",
    "screen": {
      "id": "885d55c8-869c-58dd-ba41-986754f81858",
      "name": "Living room",
      "code": "482913",
      "game_id": "deal",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "8a363c0f-97ed-5024-a83c-7cf69baff316",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "deal",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [
              {
                "id": "d016",
                "label": "4M",
                "color": "neutral",
                "subtitle": "MONEY",
                "value": "4M",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "d002",
                "label": "1M",
                "color": "neutral",
                "subtitle": "MONEY",
                "value": "1M",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "properties": {
              "green:0": [
                {
                  "id": "d037",
                  "label": "Pacific Avenue",
                  "color": "green",
                  "subtitle": "Pacific Avenue",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green"
                  ],
                  "effect": "",
                  "set_name": "Green",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    7
                  ]
                }
              ]
            }
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {
              "green:0": [
                {
                  "id": "d039",
                  "label": "Pennsylvania Avenue",
                  "color": "green",
                  "subtitle": "Pennsylvania Avenue",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green"
                  ],
                  "effect": "",
                  "set_name": "Green",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    7
                  ]
                }
              ],
              "yellow:0": [
                {
                  "id": "d034",
                  "label": "Atlantic Avenue",
                  "color": "yellow",
                  "subtitle": "Atlantic Avenue",
                  "value": "3M",
                  "suit": "property",
                  "colors": [
                    "yellow"
                  ],
                  "effect": "",
                  "set_name": "Yellow",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    6
                  ]
                }
              ],
              "sky:0": [
                {
                  "id": "d048",
                  "label": "Wild property",
                  "color": "sky",
                  "subtitle": "Wild property",
                  "value": "1M",
                  "suit": "property",
                  "colors": [
                    "brown",
                    "sky"
                  ],
                  "effect": "",
                  "set_name": "Light blue",
                  "set_size": 3,
                  "rent_ladder": [
                    1,
                    2,
                    3
                  ]
                }
              ]
            }
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 90,
        "pot": 0,
        "message": "Play up to 3 more cards, or end your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "moves": 3,
          "rent_multiplier": 1,
          "debts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": []
          },
          "pending": null,
          "payment_amount": 0,
          "property_groups": [
            {
              "color": "brown",
              "name": "Brown",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Mediterranean Avenue",
                "Baltic Avenue"
              ]
            },
            {
              "color": "sky",
              "name": "Light blue",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                3
              ],
              "properties": [
                "Oriental Avenue",
                "Vermont Avenue",
                "Connecticut Avenue"
              ]
            },
            {
              "color": "pink",
              "name": "Pink",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                4
              ],
              "properties": [
                "St. Charles Place",
                "States Avenue",
                "Virginia Avenue"
              ]
            },
            {
              "color": "orange",
              "name": "Orange",
              "set_size": 3,
              "rent_ladder": [
                1,
                3,
                5
              ],
              "properties": [
                "St. James Place",
                "Tennessee Avenue",
                "New York Avenue"
              ]
            },
            {
              "color": "red",
              "name": "Red",
              "set_size": 3,
              "rent_ladder": [
                2,
                3,
                6
              ],
              "properties": [
                "Kentucky Avenue",
                "Indiana Avenue",
                "Illinois Avenue"
              ]
            },
            {
              "color": "yellow",
              "name": "Yellow",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                6
              ],
              "properties": [
                "Atlantic Avenue",
                "Ventnor Avenue",
                "Marvin Gardens"
              ]
            },
            {
              "color": "green",
              "name": "Green",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                7
              ],
              "properties": [
                "Pacific Avenue",
                "North Carolina Avenue",
                "Pennsylvania Avenue"
              ]
            },
            {
              "color": "blue",
              "name": "Dark blue",
              "set_size": 2,
              "rent_ladder": [
                3,
                8
              ],
              "properties": [
                "Park Place",
                "Boardwalk"
              ]
            },
            {
              "color": "rail",
              "name": "Railroads",
              "set_size": 4,
              "rent_ladder": [
                1,
                2,
                3,
                4
              ],
              "properties": [
                "Reading Railroad",
                "Pennsylvania Railroad",
                "B&O Railroad",
                "Short Line"
              ]
            },
            {
              "color": "utility",
              "name": "Utilities",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Electric Company",
                "Water Works"
              ]
            }
          ],
          "collections": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "green:0",
              "color": "green",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "green:0",
              "color": "green",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "yellow:0",
              "color": "yellow",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "sky:0",
              "color": "sky",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 1
            }
          ],
          "pending_action": null,
          "payment_bundles": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Monopoly Deal · maximum seats",
    "screen": {
      "id": "2b2cf7ad-3f37-58f4-9bba-8d50d972af1f",
      "name": "Living room",
      "code": "482913",
      "game_id": "deal",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 5,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "8a363c0f-97ed-5024-a83c-7cf69baff316",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "deal",
        "phase": "playing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [
              {
                "id": "d065",
                "label": "Rent",
                "color": "green",
                "subtitle": "Rent",
                "value": "1M",
                "suit": "action",
                "colors": [
                  "green",
                  "blue"
                ],
                "effect": "rent",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "properties": {
              "rail:0": [
                {
                  "id": "d055",
                  "label": "Wild property",
                  "color": "rail",
                  "subtitle": "Wild property",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green",
                    "rail"
                  ],
                  "effect": "",
                  "set_name": "Railroads",
                  "set_size": 4,
                  "rent_ladder": [
                    1,
                    2,
                    3,
                    4
                  ]
                }
              ],
              "green:0": [
                {
                  "id": "d037",
                  "label": "Pacific Avenue",
                  "color": "green",
                  "subtitle": "Pacific Avenue",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green"
                  ],
                  "effect": "",
                  "set_name": "Green",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    7
                  ]
                }
              ]
            }
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {
              "rail:0": [
                {
                  "id": "d054",
                  "label": "Wild property",
                  "color": "rail",
                  "subtitle": "Wild property",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "sky",
                    "rail"
                  ],
                  "effect": "",
                  "set_name": "Railroads",
                  "set_size": 4,
                  "rent_ladder": [
                    1,
                    2,
                    3,
                    4
                  ]
                }
              ],
              "rail:1": [
                {
                  "id": "d045",
                  "label": "Short Line",
                  "color": "rail",
                  "subtitle": "Short Line",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "rail"
                  ],
                  "effect": "",
                  "set_name": "Railroads",
                  "set_size": 4,
                  "rent_ladder": [
                    1,
                    2,
                    3,
                    4
                  ]
                }
              ],
              "green:0": [
                {
                  "id": "d039",
                  "label": "Pennsylvania Avenue",
                  "color": "green",
                  "subtitle": "Pennsylvania Avenue",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green"
                  ],
                  "effect": "",
                  "set_name": "Green",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    7
                  ]
                }
              ]
            }
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 75,
        "pot": 0,
        "message": "Play up to 3 more cards, or end your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "moves": 3,
          "rent_multiplier": 1,
          "debts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": [],
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": []
          },
          "pending": null,
          "payment_amount": 0,
          "property_groups": [
            {
              "color": "brown",
              "name": "Brown",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Mediterranean Avenue",
                "Baltic Avenue"
              ]
            },
            {
              "color": "sky",
              "name": "Light blue",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                3
              ],
              "properties": [
                "Oriental Avenue",
                "Vermont Avenue",
                "Connecticut Avenue"
              ]
            },
            {
              "color": "pink",
              "name": "Pink",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                4
              ],
              "properties": [
                "St. Charles Place",
                "States Avenue",
                "Virginia Avenue"
              ]
            },
            {
              "color": "orange",
              "name": "Orange",
              "set_size": 3,
              "rent_ladder": [
                1,
                3,
                5
              ],
              "properties": [
                "St. James Place",
                "Tennessee Avenue",
                "New York Avenue"
              ]
            },
            {
              "color": "red",
              "name": "Red",
              "set_size": 3,
              "rent_ladder": [
                2,
                3,
                6
              ],
              "properties": [
                "Kentucky Avenue",
                "Indiana Avenue",
                "Illinois Avenue"
              ]
            },
            {
              "color": "yellow",
              "name": "Yellow",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                6
              ],
              "properties": [
                "Atlantic Avenue",
                "Ventnor Avenue",
                "Marvin Gardens"
              ]
            },
            {
              "color": "green",
              "name": "Green",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                7
              ],
              "properties": [
                "Pacific Avenue",
                "North Carolina Avenue",
                "Pennsylvania Avenue"
              ]
            },
            {
              "color": "blue",
              "name": "Dark blue",
              "set_size": 2,
              "rent_ladder": [
                3,
                8
              ],
              "properties": [
                "Park Place",
                "Boardwalk"
              ]
            },
            {
              "color": "rail",
              "name": "Railroads",
              "set_size": 4,
              "rent_ladder": [
                1,
                2,
                3,
                4
              ],
              "properties": [
                "Reading Railroad",
                "Pennsylvania Railroad",
                "B&O Railroad",
                "Short Line"
              ]
            },
            {
              "color": "utility",
              "name": "Utilities",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Electric Company",
                "Water Works"
              ]
            }
          ],
          "collections": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "rail:0",
              "color": "rail",
              "count": 1,
              "set_size": 4,
              "complete": false,
              "rent": 1
            },
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "green:0",
              "color": "green",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "rail:0",
              "color": "rail",
              "count": 1,
              "set_size": 4,
              "complete": false,
              "rent": 1
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "rail:1",
              "color": "rail",
              "count": 1,
              "set_size": 4,
              "complete": false,
              "rent": 1
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "green:0",
              "color": "green",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            }
          ],
          "pending_action": null,
          "payment_bundles": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Monopoly Deal No Mercy · minimum seats",
    "screen": {
      "id": "bd1b596a-70ba-5e68-a327-f6d00bda611f",
      "name": "Living room",
      "code": "482913",
      "game_id": "deal-no-mercy",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "004d5bc0-cc3a-539f-82dd-d2fd2797e11b",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "deal-no-mercy",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 6,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [
              {
                "id": "d016",
                "label": "10M",
                "color": "neutral",
                "subtitle": "MONEY",
                "value": "10M",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "properties": {
              "utility:0": [
                {
                  "id": "d045",
                  "label": "Water Works",
                  "color": "utility",
                  "subtitle": "Water Works",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "utility"
                  ],
                  "effect": "",
                  "set_name": "Utilities",
                  "set_size": 2,
                  "rent_ladder": [
                    1,
                    2
                  ]
                }
              ],
              "green:0": [
                {
                  "id": "d037",
                  "label": "Pennsylvania Avenue",
                  "color": "green",
                  "subtitle": "Pennsylvania Avenue",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green"
                  ],
                  "effect": "",
                  "set_name": "Green",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    7
                  ]
                }
              ]
            }
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {
              "pink:0": [
                {
                  "id": "d024",
                  "label": "States Avenue",
                  "color": "pink",
                  "subtitle": "States Avenue",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "pink"
                  ],
                  "effect": "",
                  "set_name": "Pink",
                  "set_size": 3,
                  "rent_ladder": [
                    1,
                    2,
                    4
                  ]
                }
              ],
              "orange:0": [
                {
                  "id": "d048",
                  "label": "Wild property",
                  "color": "orange",
                  "subtitle": "Wild property",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "pink",
                    "orange"
                  ],
                  "effect": "",
                  "set_name": "Orange",
                  "set_size": 3,
                  "rent_ladder": [
                    1,
                    3,
                    5
                  ]
                }
              ],
              "utility:0": [
                {
                  "id": "d054",
                  "label": "Wild property",
                  "color": "utility",
                  "subtitle": "Wild property",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "rail",
                    "utility"
                  ],
                  "effect": "",
                  "set_name": "Utilities",
                  "set_size": 2,
                  "rent_ladder": [
                    1,
                    2
                  ]
                }
              ]
            }
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 99,
        "pot": 0,
        "message": "Play up to 3 more cards, or end your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "moves": 3,
          "rent_multiplier": 1,
          "debts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": []
          },
          "pending": null,
          "payment_amount": 0,
          "property_groups": [
            {
              "color": "brown",
              "name": "Brown",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Mediterranean Avenue",
                "Baltic Avenue"
              ]
            },
            {
              "color": "sky",
              "name": "Light blue",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                3
              ],
              "properties": [
                "Oriental Avenue",
                "Vermont Avenue",
                "Connecticut Avenue"
              ]
            },
            {
              "color": "pink",
              "name": "Pink",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                4
              ],
              "properties": [
                "St. Charles Place",
                "States Avenue",
                "Virginia Avenue"
              ]
            },
            {
              "color": "orange",
              "name": "Orange",
              "set_size": 3,
              "rent_ladder": [
                1,
                3,
                5
              ],
              "properties": [
                "St. James Place",
                "Tennessee Avenue",
                "New York Avenue"
              ]
            },
            {
              "color": "red",
              "name": "Red",
              "set_size": 3,
              "rent_ladder": [
                2,
                3,
                6
              ],
              "properties": [
                "Kentucky Avenue",
                "Indiana Avenue",
                "Illinois Avenue"
              ]
            },
            {
              "color": "yellow",
              "name": "Yellow",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                6
              ],
              "properties": [
                "Atlantic Avenue",
                "Ventnor Avenue",
                "Marvin Gardens"
              ]
            },
            {
              "color": "green",
              "name": "Green",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                7
              ],
              "properties": [
                "Pacific Avenue",
                "North Carolina Avenue",
                "Pennsylvania Avenue"
              ]
            },
            {
              "color": "blue",
              "name": "Dark blue",
              "set_size": 2,
              "rent_ladder": [
                3,
                8
              ],
              "properties": [
                "Park Place",
                "Boardwalk"
              ]
            },
            {
              "color": "rail",
              "name": "Railroads",
              "set_size": 4,
              "rent_ladder": [
                1,
                2,
                3,
                4
              ],
              "properties": [
                "Reading Railroad",
                "Pennsylvania Railroad",
                "B&O Railroad",
                "Short Line"
              ]
            },
            {
              "color": "utility",
              "name": "Utilities",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Electric Company",
                "Water Works"
              ]
            }
          ],
          "collections": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "utility:0",
              "color": "utility",
              "count": 1,
              "set_size": 2,
              "complete": false,
              "rent": 1
            },
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "green:0",
              "color": "green",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "pink:0",
              "color": "pink",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 1
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "orange:0",
              "color": "orange",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 1
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "utility:0",
              "color": "utility",
              "count": 1,
              "set_size": 2,
              "complete": false,
              "rent": 1
            }
          ],
          "pending_action": null,
          "payment_bundles": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Monopoly Deal No Mercy · maximum seats",
    "screen": {
      "id": "6811e5f1-d3db-5f7d-8b85-d8b339097117",
      "name": "Living room",
      "code": "482913",
      "game_id": "deal-no-mercy",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 5,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "004d5bc0-cc3a-539f-82dd-d2fd2797e11b",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "deal-no-mercy",
        "phase": "playing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [
              {
                "id": "d002",
                "label": "1M",
                "color": "neutral",
                "subtitle": "MONEY",
                "value": "1M",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "properties": {
              "rail:0": [
                {
                  "id": "d053",
                  "label": "Wild property",
                  "color": "rail",
                  "subtitle": "Wild property",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green",
                    "rail"
                  ],
                  "effect": "",
                  "set_name": "Railroads",
                  "set_size": 4,
                  "rent_ladder": [
                    1,
                    2,
                    3,
                    4
                  ]
                }
              ],
              "green:0": [
                {
                  "id": "d037",
                  "label": "Pennsylvania Avenue",
                  "color": "green",
                  "subtitle": "Pennsylvania Avenue",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "green"
                  ],
                  "effect": "",
                  "set_name": "Green",
                  "set_size": 3,
                  "rent_ladder": [
                    2,
                    4,
                    7
                  ]
                }
              ]
            }
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 4,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {
              "utility:0": [
                {
                  "id": "d054",
                  "label": "Wild property",
                  "color": "utility",
                  "subtitle": "Wild property",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "rail",
                    "utility"
                  ],
                  "effect": "",
                  "set_name": "Utilities",
                  "set_size": 2,
                  "rent_ladder": [
                    1,
                    2
                  ]
                }
              ],
              "orange:0": [
                {
                  "id": "d048",
                  "label": "Wild property",
                  "color": "orange",
                  "subtitle": "Wild property",
                  "value": "2M",
                  "suit": "property",
                  "colors": [
                    "pink",
                    "orange"
                  ],
                  "effect": "",
                  "set_name": "Orange",
                  "set_size": 3,
                  "rent_ladder": [
                    1,
                    3,
                    5
                  ]
                }
              ],
              "blue:0": [
                {
                  "id": "d039",
                  "label": "Boardwalk",
                  "color": "blue",
                  "subtitle": "Boardwalk",
                  "value": "4M",
                  "suit": "property",
                  "colors": [
                    "blue"
                  ],
                  "effect": "",
                  "set_name": "Dark blue",
                  "set_size": 2,
                  "rent_ladder": [
                    3,
                    8
                  ]
                }
              ]
            }
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 84,
        "pot": 0,
        "message": "Play up to 3 more cards, or end your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "moves": 3,
          "rent_multiplier": 1,
          "debts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": [],
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": []
          },
          "pending": null,
          "payment_amount": 0,
          "property_groups": [
            {
              "color": "brown",
              "name": "Brown",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Mediterranean Avenue",
                "Baltic Avenue"
              ]
            },
            {
              "color": "sky",
              "name": "Light blue",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                3
              ],
              "properties": [
                "Oriental Avenue",
                "Vermont Avenue",
                "Connecticut Avenue"
              ]
            },
            {
              "color": "pink",
              "name": "Pink",
              "set_size": 3,
              "rent_ladder": [
                1,
                2,
                4
              ],
              "properties": [
                "St. Charles Place",
                "States Avenue",
                "Virginia Avenue"
              ]
            },
            {
              "color": "orange",
              "name": "Orange",
              "set_size": 3,
              "rent_ladder": [
                1,
                3,
                5
              ],
              "properties": [
                "St. James Place",
                "Tennessee Avenue",
                "New York Avenue"
              ]
            },
            {
              "color": "red",
              "name": "Red",
              "set_size": 3,
              "rent_ladder": [
                2,
                3,
                6
              ],
              "properties": [
                "Kentucky Avenue",
                "Indiana Avenue",
                "Illinois Avenue"
              ]
            },
            {
              "color": "yellow",
              "name": "Yellow",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                6
              ],
              "properties": [
                "Atlantic Avenue",
                "Ventnor Avenue",
                "Marvin Gardens"
              ]
            },
            {
              "color": "green",
              "name": "Green",
              "set_size": 3,
              "rent_ladder": [
                2,
                4,
                7
              ],
              "properties": [
                "Pacific Avenue",
                "North Carolina Avenue",
                "Pennsylvania Avenue"
              ]
            },
            {
              "color": "blue",
              "name": "Dark blue",
              "set_size": 2,
              "rent_ladder": [
                3,
                8
              ],
              "properties": [
                "Park Place",
                "Boardwalk"
              ]
            },
            {
              "color": "rail",
              "name": "Railroads",
              "set_size": 4,
              "rent_ladder": [
                1,
                2,
                3,
                4
              ],
              "properties": [
                "Reading Railroad",
                "Pennsylvania Railroad",
                "B&O Railroad",
                "Short Line"
              ]
            },
            {
              "color": "utility",
              "name": "Utilities",
              "set_size": 2,
              "rent_ladder": [
                1,
                2
              ],
              "properties": [
                "Electric Company",
                "Water Works"
              ]
            }
          ],
          "collections": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "rail:0",
              "color": "rail",
              "count": 1,
              "set_size": 4,
              "complete": false,
              "rent": 1
            },
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "key": "green:0",
              "color": "green",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 2
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "utility:0",
              "color": "utility",
              "count": 1,
              "set_size": 2,
              "complete": false,
              "rent": 1
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "orange:0",
              "color": "orange",
              "count": 1,
              "set_size": 3,
              "complete": false,
              "rent": 1
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "key": "blue:0",
              "color": "blue",
              "count": 1,
              "set_size": 2,
              "complete": false,
              "rent": 3
            }
          ],
          "pending_action": null,
          "payment_bundles": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Texas Hold’em · minimum seats",
    "screen": {
      "id": "d50acf62-05b9-5da4-bde8-df26e60229b2",
      "name": "Living room",
      "code": "482913",
      "game_id": "holdem",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "63d0560a-e3ff-5951-9980-cb310cddfe93",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "holdem",
        "phase": "river",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "8H:0",
            "label": "8 ♥",
            "color": "red",
            "subtitle": "",
            "value": "8",
            "suit": "♥",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3D:0",
            "label": "3 ♦",
            "color": "red",
            "subtitle": "",
            "value": "3",
            "suit": "♦",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "KH:0",
            "label": "K ♥",
            "color": "red",
            "subtitle": "",
            "value": "K",
            "suit": "♥",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "JH:0",
            "label": "J ♥",
            "color": "red",
            "subtitle": "",
            "value": "J",
            "suit": "♥",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "AS:0",
            "label": "A ♠",
            "color": "ink",
            "subtitle": "",
            "value": "A",
            "suit": "♠",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 4,
        "message": "Check, or bet 2 or more.",
        "actions": [],
        "winners": [],
        "detail": {
          "button": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "current_bet": 0,
          "pots": [],
          "refunds": {},
          "contributions": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 2,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 2
          },
          "live_pots": [
            {
              "amount": 4,
              "contributors": [
                "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
                "a90ad487-497e-590b-9a11-fe09c15b89b2"
              ],
              "eligible": [
                "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
                "a90ad487-497e-590b-9a11-fe09c15b89b2"
              ],
              "refund_to": null,
              "all_in": []
            }
          ],
          "hand_evaluations": {},
          "settlement_reason": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Texas Hold’em · maximum seats",
    "screen": {
      "id": "5de6ddc7-dfee-55f6-bf2d-20e0c95eefbe",
      "name": "Living room",
      "code": "482913",
      "game_id": "holdem",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 9,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "63d0560a-e3ff-5951-9980-cb310cddfe93",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "holdem",
        "phase": "preflop",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": 200,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 2,
            "score": -1,
            "chips": 199,
            "bet": 1,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 2,
            "score": -2,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 15,
        "message": "Call 2 to stay in, raise to 4 or more, or fold.",
        "actions": [],
        "winners": [],
        "detail": {
          "button": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "current_bet": 2,
          "pots": [],
          "refunds": {},
          "contributions": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 2,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 2,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 2,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 2,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 2,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 2,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 2
          },
          "live_pots": [
            {
              "amount": 15,
              "contributors": [
                "a90ad487-497e-590b-9a11-fe09c15b89b2",
                "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
                "bot:45763f3ec9f45dad8e519fb4882f3c6a",
                "10018c53-4bf9-5816-89a8-22fa2bfc578c",
                "1413b379-1a46-524c-9bde-13bac0c8a3f6",
                "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
                "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
                "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6"
              ],
              "eligible": [
                "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
                "a90ad487-497e-590b-9a11-fe09c15b89b2",
                "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
                "bot:45763f3ec9f45dad8e519fb4882f3c6a",
                "10018c53-4bf9-5816-89a8-22fa2bfc578c",
                "1413b379-1a46-524c-9bde-13bac0c8a3f6",
                "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
                "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
                "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6"
              ],
              "refund_to": null,
              "all_in": []
            }
          ],
          "hand_evaluations": {},
          "settlement_reason": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Rummy · minimum seats",
    "screen": {
      "id": "3bcc7f20-fd8c-57cb-8986-e81b9c72efd9",
      "name": "Living room",
      "code": "482913",
      "game_id": "rummy",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "27d87e2a-302a-564a-80d0-3d259b34dd32",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "rummy",
        "phase": "finished",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 13,
            "score": -20,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "KD:0",
                "label": "K ♦",
                "color": "red",
                "subtitle": "",
                "value": "K",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QS:0",
                "label": "Q ♠",
                "color": "ink",
                "subtitle": "",
                "value": "Q",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4S:0",
                "label": "4 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "4",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QH:1",
                "label": "Q ♥",
                "color": "red",
                "subtitle": "",
                "value": "Q",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2C:0",
                "label": "2 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "2",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4S:1",
                "label": "4 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "4",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JC:0",
                "label": "J ♣",
                "color": "ink",
                "subtitle": "",
                "value": "J",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4H:1",
                "label": "4 ♥",
                "color": "red",
                "subtitle": "",
                "value": "4",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8C:0",
                "label": "8 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5H:0",
                "label": "5 ♥",
                "color": "red",
                "subtitle": "",
                "value": "5",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3C:1",
                "label": "3 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KH:0",
                "label": "K ♥",
                "color": "red",
                "subtitle": "",
                "value": "K",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "TD:0",
                "label": "10 ♦",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 13,
            "score": 20,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "6S:1",
                "label": "6 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "6",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3S:0",
                "label": "3 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4D:0",
                "label": "4 ♦",
                "color": "red",
                "subtitle": "",
                "value": "4",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3D:1",
                "label": "3 ♦",
                "color": "red",
                "subtitle": "",
                "value": "3",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8S:1",
                "label": "8 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5S:0",
                "label": "5 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "5",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2H:0",
                "label": "2 ♥",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AC:1",
                "label": "A ♣",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KS:1",
                "label": "K ♠",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3S:1",
                "label": "3 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KC:1",
                "label": "K ♣",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2H:1",
                "label": "2 ♥",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5S:1",
                "label": "5 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "5",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "TC:1",
            "label": "10 ♣",
            "color": "ink",
            "subtitle": "",
            "value": "10",
            "suit": "♣",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": {
          "id": "7C:1",
          "label": "7 ♣",
          "color": "ink",
          "subtitle": "",
          "value": "7",
          "suit": "♣",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 78,
        "pot": 0,
        "message": "Last active player wins. Points settled.",
        "actions": [],
        "winners": [
          "a90ad487-497e-590b-9a11-fe09c15b89b2"
        ],
        "detail": {
          "wild_rank": "T",
          "analysis": null,
          "discard_analyses": {},
          "drop_cost": 20,
          "out": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "penalty": 20,
              "reason": "drop"
            }
          },
          "finish_reason": "last_active_player",
          "settlements": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "analysis": {
                "valid": false,
                "deadwood": 80,
                "raw_points": 80,
                "scoring_gate": false,
                "sequence_count": 1,
                "pure_sequence_count": 0,
                "melds": [
                  {
                    "cards": [
                      "QH:1",
                      "KH:0",
                      "TD:0"
                    ],
                    "kind": "sequence"
                  }
                ],
                "unmatched": [
                  "KD:0",
                  "QS:0",
                  "4S:0",
                  "2C:0",
                  "4S:1",
                  "JC:0",
                  "4H:1",
                  "8C:0",
                  "5H:0",
                  "3C:1"
                ]
              },
              "penalty": 20,
              "score": -20
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "analysis": {
                "valid": false,
                "deadwood": 71,
                "raw_points": 71,
                "scoring_gate": false,
                "sequence_count": 0,
                "pure_sequence_count": 0,
                "melds": [],
                "unmatched": [
                  "6S:1",
                  "3S:0",
                  "4D:0",
                  "3D:1",
                  "8S:1",
                  "5S:0",
                  "2H:0",
                  "AC:1",
                  "KS:1",
                  "3S:1",
                  "KC:1",
                  "2H:1",
                  "5S:1"
                ]
              },
              "penalty": null,
              "score": 20
            }
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Rummy · maximum seats",
    "screen": {
      "id": "1bdc40e2-2d31-5508-94c5-26bdfa887b5e",
      "name": "Living room",
      "code": "482913",
      "game_id": "rummy",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "27d87e2a-302a-564a-80d0-3d259b34dd32",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "rummy",
        "phase": "finished",
        "current_player": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 13,
            "score": -20,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "KD:0",
                "label": "K ♦",
                "color": "red",
                "subtitle": "",
                "value": "K",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QS:0",
                "label": "Q ♠",
                "color": "ink",
                "subtitle": "",
                "value": "Q",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4S:0",
                "label": "4 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "4",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QH:1",
                "label": "Q ♥",
                "color": "red",
                "subtitle": "",
                "value": "Q",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2C:0",
                "label": "2 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "2",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4S:1",
                "label": "4 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "4",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JC:0",
                "label": "J ♣",
                "color": "ink",
                "subtitle": "",
                "value": "J",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4H:1",
                "label": "4 ♥",
                "color": "red",
                "subtitle": "",
                "value": "4",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8C:0",
                "label": "8 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5H:0",
                "label": "5 ♥",
                "color": "red",
                "subtitle": "",
                "value": "5",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3C:1",
                "label": "3 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KH:0",
                "label": "K ♥",
                "color": "red",
                "subtitle": "",
                "value": "K",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "TD:0",
                "label": "10 ♦",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 13,
            "score": -20,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "6S:1",
                "label": "6 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "6",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3S:0",
                "label": "3 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4D:0",
                "label": "4 ♦",
                "color": "red",
                "subtitle": "",
                "value": "4",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3D:1",
                "label": "3 ♦",
                "color": "red",
                "subtitle": "",
                "value": "3",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8S:1",
                "label": "8 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5S:0",
                "label": "5 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "5",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2H:0",
                "label": "2 ♥",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AC:1",
                "label": "A ♣",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KS:1",
                "label": "K ♠",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3S:1",
                "label": "3 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KC:1",
                "label": "K ♣",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2H:1",
                "label": "2 ♥",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5S:1",
                "label": "5 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "5",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 13,
            "score": -20,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "7C:1",
                "label": "7 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "7",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9S:0",
                "label": "9 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "9",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2D:0",
                "label": "2 ♦",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6S:0",
                "label": "6 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "6",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "TC:0",
                "label": "10 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "10",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JH:0",
                "label": "J ♥",
                "color": "red",
                "subtitle": "",
                "value": "J",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3D:0",
                "label": "3 ♦",
                "color": "red",
                "subtitle": "",
                "value": "3",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9C:0",
                "label": "9 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "9",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JH:1",
                "label": "J ♥",
                "color": "red",
                "subtitle": "",
                "value": "J",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QD:0",
                "label": "Q ♦",
                "color": "red",
                "subtitle": "",
                "value": "Q",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "3C:0",
                "label": "3 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8D:1",
                "label": "8 ♦",
                "color": "red",
                "subtitle": "",
                "value": "8",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "TS:1",
                "label": "10 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "10",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 13,
            "score": -20,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TH:1",
                "label": "10 ♥",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JS:1",
                "label": "J ♠",
                "color": "ink",
                "subtitle": "",
                "value": "J",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7S:1",
                "label": "7 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "7",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6C:0",
                "label": "6 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "6",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "4C:0",
                "label": "4 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "4",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8C:1",
                "label": "8 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KS:0",
                "label": "K ♠",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AC:0",
                "label": "A ♣",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9S:1",
                "label": "9 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "9",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5C:1",
                "label": "5 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "5",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9H:0",
                "label": "9 ♥",
                "color": "red",
                "subtitle": "",
                "value": "9",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QS:1",
                "label": "Q ♠",
                "color": "ink",
                "subtitle": "",
                "value": "Q",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2S:1",
                "label": "2 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "2",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 13,
            "score": -20,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "9D:0",
                "label": "9 ♦",
                "color": "red",
                "subtitle": "",
                "value": "9",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AS:0",
                "label": "A ♠",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JK:0",
                "label": "Joker",
                "color": "violet",
                "subtitle": "",
                "value": "★",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AH:1",
                "label": "A ♥",
                "color": "red",
                "subtitle": "",
                "value": "A",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7S:0",
                "label": "7 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "7",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8S:0",
                "label": "8 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9H:1",
                "label": "9 ♥",
                "color": "red",
                "subtitle": "",
                "value": "9",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5D:1",
                "label": "5 ♦",
                "color": "red",
                "subtitle": "",
                "value": "5",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6H:1",
                "label": "6 ♥",
                "color": "red",
                "subtitle": "",
                "value": "6",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6H:0",
                "label": "6 ♥",
                "color": "red",
                "subtitle": "",
                "value": "6",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7C:0",
                "label": "7 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "7",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JK:1",
                "label": "Joker",
                "color": "violet",
                "subtitle": "",
                "value": "★",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KC:0",
                "label": "K ♣",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 13,
            "score": 100,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TH:0",
                "label": "10 ♥",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7H:1",
                "label": "7 ♥",
                "color": "red",
                "subtitle": "",
                "value": "7",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QH:0",
                "label": "Q ♥",
                "color": "red",
                "subtitle": "",
                "value": "Q",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7H:0",
                "label": "7 ♥",
                "color": "red",
                "subtitle": "",
                "value": "7",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2C:1",
                "label": "2 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "2",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8H:0",
                "label": "8 ♥",
                "color": "red",
                "subtitle": "",
                "value": "8",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "5D:0",
                "label": "5 ♦",
                "color": "red",
                "subtitle": "",
                "value": "5",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9D:1",
                "label": "9 ♦",
                "color": "red",
                "subtitle": "",
                "value": "9",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6C:1",
                "label": "6 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "6",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QC:1",
                "label": "Q ♣",
                "color": "ink",
                "subtitle": "",
                "value": "Q",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "TD:1",
                "label": "10 ♦",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JD:0",
                "label": "J ♦",
                "color": "red",
                "subtitle": "",
                "value": "J",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AH:0",
                "label": "A ♥",
                "color": "red",
                "subtitle": "",
                "value": "A",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "TC:1",
            "label": "10 ♣",
            "color": "ink",
            "subtitle": "",
            "value": "10",
            "suit": "♣",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": {
          "id": "6D:1",
          "label": "6 ♦",
          "color": "red",
          "subtitle": "",
          "value": "6",
          "suit": "♦",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 26,
        "pot": 0,
        "message": "Last active player wins. Points settled.",
        "actions": [],
        "winners": [
          "1413b379-1a46-524c-9bde-13bac0c8a3f6"
        ],
        "detail": {
          "wild_rank": "T",
          "analysis": null,
          "discard_analyses": {},
          "drop_cost": 20,
          "out": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "penalty": 20,
              "reason": "drop"
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "penalty": 20,
              "reason": "drop"
            },
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": {
              "penalty": 20,
              "reason": "drop"
            },
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": {
              "penalty": 20,
              "reason": "drop"
            },
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": {
              "penalty": 20,
              "reason": "drop"
            }
          },
          "finish_reason": "last_active_player",
          "settlements": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "analysis": {
                "valid": false,
                "deadwood": 80,
                "raw_points": 80,
                "scoring_gate": false,
                "sequence_count": 1,
                "pure_sequence_count": 0,
                "melds": [
                  {
                    "cards": [
                      "QH:1",
                      "KH:0",
                      "TD:0"
                    ],
                    "kind": "sequence"
                  }
                ],
                "unmatched": [
                  "KD:0",
                  "QS:0",
                  "4S:0",
                  "2C:0",
                  "4S:1",
                  "JC:0",
                  "4H:1",
                  "8C:0",
                  "5H:0",
                  "3C:1"
                ]
              },
              "penalty": 20,
              "score": -20
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "analysis": {
                "valid": false,
                "deadwood": 71,
                "raw_points": 71,
                "scoring_gate": false,
                "sequence_count": 0,
                "pure_sequence_count": 0,
                "melds": [],
                "unmatched": [
                  "6S:1",
                  "3S:0",
                  "4D:0",
                  "3D:1",
                  "8S:1",
                  "5S:0",
                  "2H:0",
                  "AC:1",
                  "KS:1",
                  "3S:1",
                  "KC:1",
                  "2H:1",
                  "5S:1"
                ]
              },
              "penalty": 20,
              "score": -20
            },
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": {
              "analysis": {
                "valid": false,
                "deadwood": 77,
                "raw_points": 77,
                "scoring_gate": false,
                "sequence_count": 2,
                "pure_sequence_count": 0,
                "melds": [
                  {
                    "cards": [
                      "7C:1",
                      "TC:0",
                      "9C:0"
                    ],
                    "kind": "sequence"
                  },
                  {
                    "cards": [
                      "2D:0",
                      "3D:0",
                      "TS:1"
                    ],
                    "kind": "sequence"
                  }
                ],
                "unmatched": [
                  "9S:0",
                  "6S:0",
                  "JH:0",
                  "JH:1",
                  "QD:0",
                  "3C:0",
                  "8D:1"
                ]
              },
              "penalty": 20,
              "score": -20
            },
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": {
              "analysis": {
                "valid": false,
                "deadwood": 27,
                "raw_points": 80,
                "scoring_gate": true,
                "sequence_count": 2,
                "pure_sequence_count": 2,
                "melds": [
                  {
                    "cards": [
                      "TH:1",
                      "9S:1",
                      "9H:0"
                    ],
                    "kind": "set"
                  },
                  {
                    "cards": [
                      "JS:1",
                      "KS:0",
                      "QS:1"
                    ],
                    "kind": "pure_sequence"
                  },
                  {
                    "cards": [
                      "6C:0",
                      "4C:0",
                      "5C:1"
                    ],
                    "kind": "pure_sequence"
                  }
                ],
                "unmatched": [
                  "7S:1",
                  "8C:1",
                  "AC:0",
                  "2S:1"
                ]
              },
              "penalty": 20,
              "score": -20
            },
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": {
              "analysis": {
                "valid": false,
                "deadwood": 80,
                "raw_points": 80,
                "scoring_gate": false,
                "sequence_count": 1,
                "pure_sequence_count": 0,
                "melds": [
                  {
                    "cards": [
                      "AS:0",
                      "JK:0",
                      "AH:1"
                    ],
                    "kind": "set"
                  },
                  {
                    "cards": [
                      "7S:0",
                      "8S:0",
                      "JK:1"
                    ],
                    "kind": "sequence"
                  }
                ],
                "unmatched": [
                  "9D:0",
                  "9H:1",
                  "5D:1",
                  "6H:1",
                  "6H:0",
                  "7C:0",
                  "KC:0"
                ]
              },
              "penalty": 20,
              "score": -20
            },
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": {
              "analysis": {
                "valid": false,
                "deadwood": 45,
                "raw_points": 80,
                "scoring_gate": true,
                "sequence_count": 2,
                "pure_sequence_count": 1,
                "melds": [
                  {
                    "cards": [
                      "TH:0",
                      "QH:0",
                      "AH:0"
                    ],
                    "kind": "sequence"
                  },
                  {
                    "cards": [
                      "9D:1",
                      "TD:1",
                      "JD:0"
                    ],
                    "kind": "pure_sequence"
                  }
                ],
                "unmatched": [
                  "7H:1",
                  "7H:0",
                  "2C:1",
                  "8H:0",
                  "5D:0",
                  "6C:1",
                  "QC:1"
                ]
              },
              "penalty": null,
              "score": 100
            }
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Teen Patti · minimum seats",
    "screen": {
      "id": "720ff7b5-689a-5016-b0a6-77534bd10083",
      "name": "Living room",
      "code": "482913",
      "game_id": "teen-patti",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "da88fe85-1f70-5996-8446-64f0aad22d15",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "teen-patti",
        "phase": "finished",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 3,
            "score": 1,
            "chips": 201,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "QC:0",
                "label": "Q ♣",
                "color": "ink",
                "subtitle": "",
                "value": "Q",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7H:0",
                "label": "7 ♥",
                "color": "red",
                "subtitle": "",
                "value": "7",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "7S:0",
                "label": "7 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "7",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 3,
            "score": -1,
            "chips": 199,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "3S:0",
                "label": "3 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "3",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KD:0",
                "label": "K ♦",
                "color": "red",
                "subtitle": "",
                "value": "K",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8H:0",
                "label": "8 ♥",
                "color": "red",
                "subtitle": "",
                "value": "8",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 3,
        "message": "Show: pair beats high card.",
        "actions": [],
        "winners": [
          "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958"
        ],
        "detail": {
          "stake": 1,
          "blind": false,
          "seen": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": false,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": false
          },
          "sideshow": null,
          "sideshow_target": null,
          "sideshow_cost": null,
          "paid": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 2,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1
          },
          "out_reasons": {
            "a90ad487-497e-590b-9a11-fe09c15b89b2": "lost_show"
          },
          "sideshow_result": null,
          "finish_reason": "show",
          "hand_evaluations": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "category": "Pair",
              "rank": [
                1,
                7,
                12
              ],
              "description": "Pair of 7s, queen kicker",
              "short": "Pair of 7s"
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "category": "High card",
              "rank": [
                0,
                13,
                8,
                3
              ],
              "description": "King high (K-8-3)",
              "short": "King high"
            }
          },
          "own_evaluation": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Teen Patti · maximum seats",
    "screen": {
      "id": "04d9e595-7091-5759-b8e3-884b2c0a55c9",
      "name": "Living room",
      "code": "482913",
      "game_id": "teen-patti",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "da88fe85-1f70-5996-8446-64f0aad22d15",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "teen-patti",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 3,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 3,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 3,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 3,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 3,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 3,
            "score": -2,
            "chips": 198,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 12,
        "message": "Bet blind 1–2, see your cards or pack.",
        "actions": [],
        "winners": [],
        "detail": {
          "stake": 1,
          "blind": false,
          "seen": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": false,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": false,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": false,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": false,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": false,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": false
          },
          "sideshow": null,
          "sideshow_target": null,
          "sideshow_cost": null,
          "paid": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 2,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 2,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 2,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 2,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 2,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 2
          },
          "out_reasons": {},
          "sideshow_result": null,
          "finish_reason": null,
          "hand_evaluations": {},
          "own_evaluation": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Blackjack · minimum seats",
    "screen": {
      "id": "ca7cf8b1-848c-5ee5-9bdc-4f3b6a2d7217",
      "name": "Living room",
      "code": "482913",
      "game_id": "blackjack",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "03f4f127-0206-55f2-ae0f-ecc831789692",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "blackjack",
        "phase": "finished",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 2,
            "chips": 202,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TS:0",
                "label": "10 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "10",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6C:5",
                "label": "6 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "6",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "7C:2",
            "label": "7 ♣",
            "color": "ink",
            "subtitle": "",
            "value": "7",
            "suit": "♣",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5C:0",
            "label": "5 ♣",
            "color": "ink",
            "subtitle": "",
            "value": "5",
            "suit": "♣",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3S:3",
            "label": "3 ♠",
            "color": "ink",
            "subtitle": "",
            "value": "3",
            "suit": "♠",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "TS:4",
            "label": "10 ♠",
            "color": "ink",
            "subtitle": "",
            "value": "10",
            "suit": "♠",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 306,
        "pot": 0,
        "message": "Dealer busts with 25; wagers settled.",
        "actions": [],
        "winners": [
          "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958"
        ],
        "detail": {
          "dealer_hidden": false,
          "hand_index": 0,
          "active_hand_index": null,
          "hands": [],
          "insurance": {
            "stake": 0,
            "payout": 0,
            "net": 0
          },
          "dealer_natural": false,
          "settlements": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "hands": [
                {
                  "cards": [
                    {
                      "id": "TS:0",
                      "label": "10 ♠",
                      "color": "ink",
                      "subtitle": "",
                      "value": "10",
                      "suit": "♠",
                      "colors": [],
                      "effect": "",
                      "set_name": null,
                      "set_size": null,
                      "rent_ladder": []
                    },
                    {
                      "id": "6C:5",
                      "label": "6 ♣",
                      "color": "ink",
                      "subtitle": "",
                      "value": "6",
                      "suit": "♣",
                      "colors": [],
                      "effect": "",
                      "set_name": null,
                      "set_size": null,
                      "rent_ladder": []
                    }
                  ],
                  "bet": 2,
                  "total": 16,
                  "soft": false,
                  "done": true,
                  "split": false,
                  "settlement": {
                    "outcome": "win",
                    "reason": "Dealer busts",
                    "payout": 4,
                    "net": 2,
                    "natural": false
                  }
                }
              ],
              "insurance": {
                "stake": 0,
                "payout": 0,
                "net": 0
              },
              "net": 2
            }
          },
          "public_hands": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              {
                "size": 2,
                "bet": 2,
                "total": 16,
                "soft": false,
                "done": true,
                "split": false
              }
            ]
          },
          "insured": {}
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Blackjack · maximum seats",
    "screen": {
      "id": "1aa57e9a-5a11-504b-877a-bae6eafc4773",
      "name": "Living room",
      "code": "482913",
      "game_id": "blackjack",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 7,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "03f4f127-0206-55f2-ae0f-ecc831789692",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "blackjack",
        "phase": "betting",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": 198,
            "bet": 2,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": 200,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 312,
        "pot": 0,
        "message": "Bet 2–200 chips (even amounts).",
        "actions": [],
        "winners": [],
        "detail": {
          "dealer_hidden": false,
          "hand_index": 0,
          "active_hand_index": null,
          "hands": [],
          "insurance": {
            "stake": 0,
            "payout": null,
            "net": null
          },
          "dealer_natural": null,
          "settlements": {},
          "public_hands": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": [],
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": [],
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": [],
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": []
          },
          "insured": {}
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Roulette · minimum seats",
    "screen": {
      "id": "cb14aac0-a1bf-5a10-ad9a-235df219a21d",
      "name": "Living room",
      "code": "482913",
      "game_id": "roulette",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "b2ca8258-986c-5e29-bbaf-611f77e44333",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "roulette",
        "phase": "finished",
        "current_player": null,
        "players": [],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Roulette · maximum seats",
    "screen": {
      "id": "6c827e07-83d0-5e84-b326-a9e3cd7871a6",
      "name": "Living room",
      "code": "482913",
      "game_id": "roulette",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "b2ca8258-986c-5e29-bbaf-611f77e44333",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "roulette",
        "phase": "finished",
        "current_player": null,
        "players": [],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Slots · minimum seats",
    "screen": {
      "id": "2d70887b-0df4-56ef-a592-fc544bf06d89",
      "name": "Living room",
      "code": "482913",
      "game_id": "slots",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "945a4494-b98e-5aa4-813d-325f923052b9",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "slots",
        "phase": "finished",
        "current_player": null,
        "players": [],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Slots · maximum seats",
    "screen": {
      "id": "eb758014-2ed1-58bd-9ba9-1f09d4e53d80",
      "name": "Living room",
      "code": "482913",
      "game_id": "slots",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "945a4494-b98e-5aa4-813d-325f923052b9",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "slots",
        "phase": "finished",
        "current_player": null,
        "players": [],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Skyjo · minimum seats",
    "screen": {
      "id": "f3da2f17-7297-51d5-ab4e-145e749cc286",
      "name": "Living room",
      "code": "482913",
      "game_id": "skyjo",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "4e4afacd-035a-5f2d-8a50-f19fbece0e12",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "skyjo",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              {
                "id": "sky:8:8",
                "label": "8",
                "color": "yellow",
                "subtitle": "SKYJO",
                "value": "8",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              null,
              null,
              null,
              {
                "id": "sky:2:9",
                "label": "2",
                "color": "green",
                "subtitle": "SKYJO",
                "value": "2",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              {
                "id": "sky:12:8",
                "label": "12",
                "color": "coral",
                "subtitle": "SKYJO",
                "value": "12",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              {
                "id": "sky:-1:2",
                "label": "-1",
                "color": "blue",
                "subtitle": "SKYJO",
                "value": "-1",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              null,
              null,
              {
                "id": "sky:7:8",
                "label": "7",
                "color": "yellow",
                "subtitle": "SKYJO",
                "value": "7",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": {
          "id": "sky:8:7",
          "label": "8",
          "color": "yellow",
          "subtitle": "SKYJO",
          "value": "8",
          "suit": "",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 125,
        "pot": 0,
        "message": "Draw a card, or take the 8 from the discard pile.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "finisher": null,
          "remaining": [],
          "round_ledger": {}
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Skyjo · maximum seats",
    "screen": {
      "id": "b2aec801-a7ad-5854-baa4-1147d2e62e8c",
      "name": "Living room",
      "code": "482913",
      "game_id": "skyjo",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 8,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "4e4afacd-035a-5f2d-8a50-f19fbece0e12",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "skyjo",
        "phase": "opening",
        "current_player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              {
                "id": "sky:8:8",
                "label": "8",
                "color": "yellow",
                "subtitle": "SKYJO",
                "value": "8",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              null,
              null,
              null,
              {
                "id": "sky:2:9",
                "label": "2",
                "color": "green",
                "subtitle": "SKYJO",
                "value": "2",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              {
                "id": "sky:12:8",
                "label": "12",
                "color": "coral",
                "subtitle": "SKYJO",
                "value": "12",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              null,
              null,
              null,
              null,
              null,
              {
                "id": "sky:7:8",
                "label": "7",
                "color": "yellow",
                "subtitle": "SKYJO",
                "value": "7",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              {
                "id": "sky:7:4",
                "label": "7",
                "color": "yellow",
                "subtitle": "SKYJO",
                "value": "7",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "sky:2:6",
                "label": "2",
                "color": "green",
                "subtitle": "SKYJO",
                "value": "2",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null,
              null
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": {
          "id": "sky:0:13",
          "label": "0",
          "color": "blue",
          "subtitle": "SKYJO",
          "value": "0",
          "suit": "",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 53,
        "pot": 0,
        "message": "Turn over two of your cards to begin.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "finisher": null,
          "remaining": [],
          "round_ledger": {}
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Pop Tarot · minimum seats",
    "screen": {
      "id": "b494bfcc-9579-534f-a534-8cf305182a5d",
      "name": "Living room",
      "code": "482913",
      "game_id": "tarot",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "39fec7a1-4571-53e0-97ac-6657ff2790ab",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "tarot",
        "phase": "reading",
        "current_player": null,
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Pop Tarot · maximum seats",
    "screen": {
      "id": "b04e622b-541d-57c3-b0df-46b095566cd1",
      "name": "Living room",
      "code": "482913",
      "game_id": "tarot",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "39fec7a1-4571-53e0-97ac-6657ff2790ab",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "tarot",
        "phase": "reading",
        "current_player": null,
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Four in a Row · minimum seats",
    "screen": {
      "id": "5e8bdf0f-498e-5e00-bbaa-679246dc150c",
      "name": "Living room",
      "code": "482913",
      "game_id": "four-in-a-row",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "a5ede831-f9e8-57df-8371-89631910fbb5",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "four-in-a-row",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Row 1, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Row 1, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Row 1, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Row 1, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Row 1, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Row 1, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Row 1, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Row 2, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Row 2, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Row 2, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Row 2, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Row 2, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Row 2, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Row 2, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Row 3, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Row 3, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Row 3, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Row 3, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Row 3, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Row 3, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Row 3, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Row 4, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Row 4, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Row 4, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Row 4, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "Row 4, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "Row 4, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "Row 4, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "Row 5, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "Row 5, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "Row 5, column 3",
            "color": "gold",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "Row 5, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "Row 5, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "Row 5, column 6",
            "color": "gold",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "Row 5, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "Row 6, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "36",
            "label": "Row 6, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "37",
            "label": "Row 6, column 3",
            "color": "gold",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "38",
            "label": "Row 6, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "39",
            "label": "Row 6, column 5",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "40",
            "label": "Row 6, column 6",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "41",
            "label": "Row 6, column 7",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "You drop coral discs. Choose a column.",
        "actions": [],
        "winners": [],
        "detail": {
          "rows": 6,
          "columns": 7,
          "draw": false,
          "last_move": 33,
          "outcome_reason": null,
          "winning_cells": [],
          "landing": {
            "0": 35,
            "1": 36,
            "2": 23,
            "3": 38,
            "4": 32,
            "5": 26,
            "6": 34
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Four in a Row · maximum seats",
    "screen": {
      "id": "afd3c583-6334-5249-9e84-e688de01a40b",
      "name": "Living room",
      "code": "482913",
      "game_id": "four-in-a-row",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "a5ede831-f9e8-57df-8371-89631910fbb5",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "four-in-a-row",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Row 1, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Row 1, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Row 1, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Row 1, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Row 1, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Row 1, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Row 1, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Row 2, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Row 2, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Row 2, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Row 2, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Row 2, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Row 2, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Row 2, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Row 3, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Row 3, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Row 3, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Row 3, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Row 3, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Row 3, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Row 3, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Row 4, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Row 4, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Row 4, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Row 4, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "Row 4, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "Row 4, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "Row 4, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "Row 5, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "Row 5, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "Row 5, column 3",
            "color": "gold",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "Row 5, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "Row 5, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "Row 5, column 6",
            "color": "gold",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "Row 5, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "Row 6, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "36",
            "label": "Row 6, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "37",
            "label": "Row 6, column 3",
            "color": "gold",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "38",
            "label": "Row 6, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "39",
            "label": "Row 6, column 5",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "40",
            "label": "Row 6, column 6",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "41",
            "label": "Row 6, column 7",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "You drop coral discs. Choose a column.",
        "actions": [],
        "winners": [],
        "detail": {
          "rows": 6,
          "columns": 7,
          "draw": false,
          "last_move": 33,
          "outcome_reason": null,
          "winning_cells": [],
          "landing": {
            "0": 35,
            "1": 36,
            "2": 23,
            "3": 38,
            "4": 32,
            "5": 26,
            "6": 34
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Reversi · minimum seats",
    "screen": {
      "id": "8031f72a-70d8-5460-8f7b-f050d4bd5377",
      "name": "Living room",
      "code": "482913",
      "game_id": "reversi",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "2073964b-c4c2-50dd-84de-ff51eac43ff9",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "reversi",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 6,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Row 1, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Row 1, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Row 1, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Row 1, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Row 1, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Row 1, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Row 1, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Row 1, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Row 2, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Row 2, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Row 2, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Row 2, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Row 2, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Row 2, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Row 2, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Row 2, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Row 3, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Row 3, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Row 3, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Row 3, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Row 3, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Row 3, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Row 3, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Row 3, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Row 4, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "Row 4, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "Row 4, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "Row 4, column 4",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "Row 4, column 5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "Row 4, column 6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "Row 4, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "Row 4, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "Row 5, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "Row 5, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "Row 5, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "Row 5, column 4",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "36",
            "label": "Row 5, column 5",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "37",
            "label": "Row 5, column 6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "38",
            "label": "Row 5, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "39",
            "label": "Row 5, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "40",
            "label": "Row 6, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "41",
            "label": "Row 6, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "42",
            "label": "Row 6, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "43",
            "label": "Row 6, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "44",
            "label": "Row 6, column 5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "45",
            "label": "Row 6, column 6",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "46",
            "label": "Row 6, column 7",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "47",
            "label": "Row 6, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "48",
            "label": "Row 7, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "49",
            "label": "Row 7, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "50",
            "label": "Row 7, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "51",
            "label": "Row 7, column 4",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "52",
            "label": "Row 7, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "53",
            "label": "Row 7, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "54",
            "label": "Row 7, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "55",
            "label": "Row 7, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "56",
            "label": "Row 8, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "57",
            "label": "Row 8, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "58",
            "label": "Row 8, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "59",
            "label": "Row 8, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "60",
            "label": "Row 8, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "61",
            "label": "Row 8, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "62",
            "label": "Row 8, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "63",
            "label": "Row 8, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "You play Black. Choose a marked square to flip discs.",
        "actions": [],
        "winners": [],
        "detail": {
          "rows": 8,
          "columns": 8,
          "draw": false,
          "last_move": 51,
          "outcome_reason": null,
          "winning_cells": [],
          "flips": {
            "18": [
              27
            ],
            "19": [
              27,
              28,
              37
            ],
            "20": [
              28
            ],
            "21": [
              28,
              29,
              37
            ],
            "22": [
              29
            ],
            "38": [
              37
            ],
            "43": [
              44
            ],
            "52": [
              44
            ],
            "53": [
              44
            ]
          },
          "last_flips": [
            44
          ],
          "passed": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Reversi · maximum seats",
    "screen": {
      "id": "a64d83c8-1c15-5997-9c2a-df317284fa74",
      "name": "Living room",
      "code": "482913",
      "game_id": "reversi",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "2073964b-c4c2-50dd-84de-ff51eac43ff9",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "reversi",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 6,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Row 1, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Row 1, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Row 1, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Row 1, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Row 1, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Row 1, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Row 1, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Row 1, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Row 2, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Row 2, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Row 2, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Row 2, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Row 2, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Row 2, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Row 2, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Row 2, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Row 3, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Row 3, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Row 3, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Row 3, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Row 3, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Row 3, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Row 3, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Row 3, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Row 4, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "Row 4, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "Row 4, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "Row 4, column 4",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "Row 4, column 5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "Row 4, column 6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "Row 4, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "Row 4, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "Row 5, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "Row 5, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "Row 5, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "Row 5, column 4",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "36",
            "label": "Row 5, column 5",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "37",
            "label": "Row 5, column 6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "38",
            "label": "Row 5, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "39",
            "label": "Row 5, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "40",
            "label": "Row 6, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "41",
            "label": "Row 6, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "42",
            "label": "Row 6, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "43",
            "label": "Row 6, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "44",
            "label": "Row 6, column 5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "45",
            "label": "Row 6, column 6",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "46",
            "label": "Row 6, column 7",
            "color": "ink",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "47",
            "label": "Row 6, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "48",
            "label": "Row 7, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "49",
            "label": "Row 7, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "50",
            "label": "Row 7, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "51",
            "label": "Row 7, column 4",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "52",
            "label": "Row 7, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "53",
            "label": "Row 7, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "54",
            "label": "Row 7, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "55",
            "label": "Row 7, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "56",
            "label": "Row 8, column 1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "57",
            "label": "Row 8, column 2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "58",
            "label": "Row 8, column 3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "59",
            "label": "Row 8, column 4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "60",
            "label": "Row 8, column 5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "61",
            "label": "Row 8, column 6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "62",
            "label": "Row 8, column 7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "63",
            "label": "Row 8, column 8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "You play Black. Choose a marked square to flip discs.",
        "actions": [],
        "winners": [],
        "detail": {
          "rows": 8,
          "columns": 8,
          "draw": false,
          "last_move": 51,
          "outcome_reason": null,
          "winning_cells": [],
          "flips": {
            "18": [
              27
            ],
            "19": [
              27,
              28,
              37
            ],
            "20": [
              28
            ],
            "21": [
              28,
              29,
              37
            ],
            "22": [
              29
            ],
            "38": [
              37
            ],
            "43": [
              44
            ],
            "52": [
              44
            ],
            "53": [
              44
            ]
          },
          "last_flips": [
            44
          ],
          "passed": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Word Agents · minimum seats",
    "screen": {
      "id": "834005f7-eab1-5cf2-a41c-284b1eace660",
      "name": "Living room",
      "code": "482913",
      "game_id": "word-agents",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 4,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "605177d0-1725-5f98-9647-b5a36799f639",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "word-agents",
        "phase": "guess",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Knife",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Knife",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Valley",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Valley",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Bird",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Bird",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Earth",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Earth",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Volcano",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Volcano",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Beach",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Beach",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Saddle",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Saddle",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Lamp",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Lamp",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Spark",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Spark",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Desert",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Desert",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Shadow",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Shadow",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Field",
            "color": "blue",
            "subtitle": "revealed",
            "value": "Field",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Toast",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Toast",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Ladder",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Ladder",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Robot",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Robot",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Tunnel",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Tunnel",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Wheel",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Wheel",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Rocket",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Rocket",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Grass",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Grass",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Spider",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Spider",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Horse",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Horse",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Yard",
            "color": "coral",
            "subtitle": "revealed",
            "value": "Yard",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Bridge",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Bridge",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Paint",
            "color": "blue",
            "subtitle": "revealed",
            "value": "Paint",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Diamond",
            "color": "blue",
            "subtitle": "revealed",
            "value": "Diamond",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose a word for “galactic” (9). Talk it over first; up to 10 guesses.",
        "actions": [],
        "winners": [],
        "detail": {
          "active_team": 0,
          "clue": "galactic",
          "clue_count": 9,
          "guesses_left": 10,
          "last_clue": {
            "team": 1,
            "clue": "galactic",
            "count": 5
          },
          "turn_end": null,
          "winning_team": null,
          "last_reveal": {
            "cell": "21",
            "word": "Yard",
            "player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "identity": "coral"
          },
          "role": "operative",
          "teams": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 1
          },
          "spymasters": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "remaining": [
            7,
            6
          ]
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Word Agents · maximum seats",
    "screen": {
      "id": "acd75fe6-c81e-57a6-b872-92d15871ea10",
      "name": "Living room",
      "code": "482913",
      "game_id": "word-agents",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 10,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "605177d0-1725-5f98-9647-b5a36799f639",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "word-agents",
        "phase": "guess",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 3,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Knife",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Knife",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Valley",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Valley",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Bird",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Bird",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Earth",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Earth",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Volcano",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Volcano",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Beach",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Beach",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Saddle",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Saddle",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Lamp",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Lamp",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Spark",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Spark",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Desert",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Desert",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Shadow",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Shadow",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Field",
            "color": "blue",
            "subtitle": "revealed",
            "value": "Field",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Toast",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Toast",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Ladder",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Ladder",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Robot",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Robot",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Tunnel",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Tunnel",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Wheel",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Wheel",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Rocket",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Rocket",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Grass",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Grass",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Spider",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Spider",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Horse",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Horse",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Yard",
            "color": "coral",
            "subtitle": "revealed",
            "value": "Yard",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Bridge",
            "color": "unknown",
            "subtitle": "hidden",
            "value": "Bridge",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Paint",
            "color": "blue",
            "subtitle": "revealed",
            "value": "Paint",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Diamond",
            "color": "blue",
            "subtitle": "revealed",
            "value": "Diamond",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose a word for “galactic” (9). Talk it over first; up to 10 guesses.",
        "actions": [],
        "winners": [],
        "detail": {
          "active_team": 0,
          "clue": "galactic",
          "clue_count": 9,
          "guesses_left": 10,
          "last_clue": {
            "team": 1,
            "clue": "galactic",
            "count": 5
          },
          "turn_end": null,
          "winning_team": null,
          "last_reveal": {
            "cell": "21",
            "word": "Yard",
            "player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "identity": "coral"
          },
          "role": "operative",
          "teams": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 1,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 1,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 1,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 1
          },
          "spymasters": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "remaining": [
            7,
            6
          ]
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Gem Market · minimum seats",
    "screen": {
      "id": "0471e5ae-4f8f-5a02-8715-e686b698f6af",
      "name": "Living room",
      "code": "482913",
      "game_id": "gem-market",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "1913b21b-0f35-5d0b-befa-04f8951f0257",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "gem-market",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 3,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null,
              null
            ],
            "bank": [],
            "properties": {
              "Developments": [],
              "Patrons": []
            }
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {
              "Developments": [
                {
                  "id": "gem-1-pearl-1",
                  "label": "Pearl Workshop",
                  "color": "pearl",
                  "subtitle": "2 ruby · 1 emerald · 1 onyx",
                  "value": "0",
                  "suit": "development",
                  "colors": [],
                  "effect": "",
                  "set_name": null,
                  "set_size": null,
                  "rent_ladder": []
                }
              ],
              "Patrons": []
            }
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "gem-1-ruby-2",
            "label": "Ruby Workshop",
            "color": "ruby",
            "subtitle": "2 emerald · 2 pearl",
            "value": "0",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-1-pearl-5",
            "label": "Pearl Workshop",
            "color": "pearl",
            "subtitle": "2 sapphire · 2 ruby · 1 onyx",
            "value": "1",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-1-emerald-3",
            "label": "Emerald Workshop",
            "color": "emerald",
            "subtitle": "1 emerald · 1 onyx · 1 pearl · 1 sapphire · 1 ruby",
            "value": "1",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-1-ruby-3",
            "label": "Ruby Workshop",
            "color": "ruby",
            "subtitle": "1 ruby · 1 emerald · 1 onyx · 1 pearl · 1 sapphire",
            "value": "1",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-ruby-3",
            "label": "Ruby Guild",
            "color": "ruby",
            "subtitle": "2 ruby · 2 emerald · 2 onyx · 2 pearl",
            "value": "2",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-sapphire-4",
            "label": "Sapphire Guild",
            "color": "sapphire",
            "subtitle": "4 ruby · 2 emerald · 2 pearl",
            "value": "3",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-emerald-0",
            "label": "Emerald Guild",
            "color": "emerald",
            "subtitle": "2 onyx · 3 pearl · 2 sapphire",
            "value": "2",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-pearl-2",
            "label": "Pearl Guild",
            "color": "pearl",
            "subtitle": "3 sapphire · 3 emerald · 2 onyx",
            "value": "3",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-onyx-1",
            "label": "Onyx Palace",
            "color": "onyx",
            "subtitle": "7 sapphire · 3 emerald",
            "value": "5",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-ruby-1",
            "label": "Ruby Palace",
            "color": "ruby",
            "subtitle": "7 onyx · 3 sapphire",
            "value": "5",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-emerald-2",
            "label": "Emerald Palace",
            "color": "emerald",
            "subtitle": "3 emerald · 3 onyx · 3 pearl · 3 sapphire",
            "value": "4",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-ruby-0",
            "label": "Ruby Palace",
            "color": "ruby",
            "subtitle": "3 emerald · 3 onyx · 5 pearl",
            "value": "4",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-0",
            "label": "Patron of Pearl, Sapphire & Ruby",
            "color": "gold",
            "subtitle": "3 pearl · 3 sapphire · 3 ruby",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-9",
            "label": "Patron of Ruby, Emerald & Onyx",
            "color": "gold",
            "subtitle": "3 ruby · 3 emerald · 3 onyx",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-6",
            "label": "Patron of Sapphire, Ruby & Emerald",
            "color": "gold",
            "subtitle": "3 sapphire · 3 ruby · 3 emerald",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 74,
        "pot": 0,
        "message": "Take 3 different gems or 2 of one colour, or buy or reserve a development.",
        "actions": [],
        "winners": [],
        "detail": {
          "bank": {
            "pearl": 4,
            "sapphire": 3,
            "ruby": 4,
            "emerald": 4,
            "onyx": 4,
            "gold": 2
          },
          "tokens": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0,
              "gold": 3
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "pearl": 0,
              "sapphire": 1,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0,
              "gold": 0
            }
          },
          "bonuses": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "pearl": 1,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0
            }
          },
          "card_info": {
            "gem-2-sapphire-4": {
              "tier": 2,
              "cost": {
                "ruby": 4,
                "emerald": 2,
                "pearl": 2
              },
              "bonus": "sapphire",
              "points": 3
            },
            "gem-3-ruby-0": {
              "tier": 3,
              "cost": {
                "emerald": 3,
                "onyx": 3,
                "pearl": 5
              },
              "bonus": "ruby",
              "points": 4
            },
            "gem-3-emerald-2": {
              "tier": 3,
              "cost": {
                "emerald": 3,
                "onyx": 3,
                "pearl": 3,
                "sapphire": 3
              },
              "bonus": "emerald",
              "points": 4
            },
            "gem-2-pearl-2": {
              "tier": 2,
              "cost": {
                "sapphire": 3,
                "emerald": 3,
                "onyx": 2
              },
              "bonus": "pearl",
              "points": 3
            },
            "gem-1-ruby-3": {
              "tier": 1,
              "cost": {
                "ruby": 1,
                "emerald": 1,
                "onyx": 1,
                "pearl": 1,
                "sapphire": 1
              },
              "bonus": "ruby",
              "points": 1
            },
            "gem-3-onyx-1": {
              "tier": 3,
              "cost": {
                "sapphire": 7,
                "emerald": 3
              },
              "bonus": "onyx",
              "points": 5
            },
            "gem-3-ruby-1": {
              "tier": 3,
              "cost": {
                "onyx": 7,
                "sapphire": 3
              },
              "bonus": "ruby",
              "points": 5
            },
            "gem-1-pearl-5": {
              "tier": 1,
              "cost": {
                "sapphire": 2,
                "ruby": 2,
                "onyx": 1
              },
              "bonus": "pearl",
              "points": 1
            },
            "gem-1-emerald-3": {
              "tier": 1,
              "cost": {
                "emerald": 1,
                "onyx": 1,
                "pearl": 1,
                "sapphire": 1,
                "ruby": 1
              },
              "bonus": "emerald",
              "points": 1
            },
            "gem-2-ruby-3": {
              "tier": 2,
              "cost": {
                "ruby": 2,
                "emerald": 2,
                "onyx": 2,
                "pearl": 2
              },
              "bonus": "ruby",
              "points": 2
            },
            "gem-1-pearl-1": {
              "tier": 1,
              "cost": {
                "ruby": 2,
                "emerald": 1,
                "onyx": 1
              },
              "bonus": "pearl",
              "points": 0
            },
            "gem-2-emerald-0": {
              "tier": 2,
              "cost": {
                "onyx": 2,
                "pearl": 3,
                "sapphire": 2
              },
              "bonus": "emerald",
              "points": 2
            },
            "gem-1-ruby-2": {
              "tier": 1,
              "cost": {
                "emerald": 2,
                "pearl": 2
              },
              "bonus": "ruby",
              "points": 0
            }
          },
          "patron_costs": {
            "patron-0": {
              "pearl": 3,
              "sapphire": 3,
              "ruby": 3
            },
            "patron-9": {
              "ruby": 3,
              "emerald": 3,
              "onyx": 3
            },
            "patron-6": {
              "sapphire": 3,
              "ruby": 3,
              "emerald": 3
            }
          },
          "final_round": false,
          "purchase_quotes": {},
          "return_count": 0,
          "reservation_limit": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Gem Market · maximum seats",
    "screen": {
      "id": "4a30e4fd-2055-5b1d-a7a5-46bba8999d79",
      "name": "Living room",
      "code": "482913",
      "game_id": "gem-market",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 4,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "1913b21b-0f35-5d0b-befa-04f8951f0257",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "gem-market",
        "phase": "playing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {
              "Developments": [],
              "Patrons": []
            }
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null
            ],
            "bank": [],
            "properties": {
              "Developments": [],
              "Patrons": []
            }
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null
            ],
            "bank": [],
            "properties": {
              "Developments": [],
              "Patrons": []
            }
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {
              "Developments": [],
              "Patrons": []
            }
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "gem-1-ruby-2",
            "label": "Ruby Workshop",
            "color": "ruby",
            "subtitle": "2 emerald · 2 pearl",
            "value": "0",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-1-pearl-5",
            "label": "Pearl Workshop",
            "color": "pearl",
            "subtitle": "2 sapphire · 2 ruby · 1 onyx",
            "value": "1",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-1-pearl-1",
            "label": "Pearl Workshop",
            "color": "pearl",
            "subtitle": "2 ruby · 1 emerald · 1 onyx",
            "value": "0",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-1-ruby-3",
            "label": "Ruby Workshop",
            "color": "ruby",
            "subtitle": "1 ruby · 1 emerald · 1 onyx · 1 pearl · 1 sapphire",
            "value": "1",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-ruby-3",
            "label": "Ruby Guild",
            "color": "ruby",
            "subtitle": "2 ruby · 2 emerald · 2 onyx · 2 pearl",
            "value": "2",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-sapphire-4",
            "label": "Sapphire Guild",
            "color": "sapphire",
            "subtitle": "4 ruby · 2 emerald · 2 pearl",
            "value": "3",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-emerald-0",
            "label": "Emerald Guild",
            "color": "emerald",
            "subtitle": "2 onyx · 3 pearl · 2 sapphire",
            "value": "2",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-2-pearl-5",
            "label": "Pearl Guild",
            "color": "pearl",
            "subtitle": "1 pearl · 1 sapphire · 4 ruby · 1 emerald · 1 onyx",
            "value": "2",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-ruby-0",
            "label": "Ruby Palace",
            "color": "ruby",
            "subtitle": "3 emerald · 3 onyx · 5 pearl",
            "value": "4",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-ruby-1",
            "label": "Ruby Palace",
            "color": "ruby",
            "subtitle": "7 onyx · 3 sapphire",
            "value": "5",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-pearl-2",
            "label": "Pearl Palace",
            "color": "pearl",
            "subtitle": "3 pearl · 3 sapphire · 3 ruby · 3 emerald",
            "value": "4",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "gem-3-sapphire-2",
            "label": "Sapphire Palace",
            "color": "sapphire",
            "subtitle": "3 sapphire · 3 ruby · 3 emerald · 3 onyx",
            "value": "4",
            "suit": "development",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-0",
            "label": "Patron of Pearl, Sapphire & Ruby",
            "color": "gold",
            "subtitle": "3 pearl · 3 sapphire · 3 ruby",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-9",
            "label": "Patron of Ruby, Emerald & Onyx",
            "color": "gold",
            "subtitle": "3 ruby · 3 emerald · 3 onyx",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-6",
            "label": "Patron of Sapphire, Ruby & Emerald",
            "color": "gold",
            "subtitle": "3 sapphire · 3 ruby · 3 emerald",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-3",
            "label": "Patron of Pearl, Ruby & Emerald",
            "color": "gold",
            "subtitle": "3 pearl · 3 ruby · 3 emerald",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "patron-8",
            "label": "Patron of Sapphire, Emerald & Onyx",
            "color": "gold",
            "subtitle": "3 sapphire · 3 emerald · 3 onyx",
            "value": "3",
            "suit": "patron",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 74,
        "pot": 0,
        "message": "Take 3 different gems or 2 of one colour, or buy or reserve a development.",
        "actions": [],
        "winners": [],
        "detail": {
          "bank": {
            "pearl": 7,
            "sapphire": 4,
            "ruby": 7,
            "emerald": 6,
            "onyx": 6,
            "gold": 1
          },
          "tokens": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0,
              "gold": 2
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "pearl": 0,
              "sapphire": 1,
              "ruby": 0,
              "emerald": 1,
              "onyx": 1,
              "gold": 1
            },
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0,
              "gold": 1
            },
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": {
              "pearl": 0,
              "sapphire": 2,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0,
              "gold": 0
            }
          },
          "bonuses": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0
            },
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0
            },
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": {
              "pearl": 0,
              "sapphire": 0,
              "ruby": 0,
              "emerald": 0,
              "onyx": 0
            }
          },
          "card_info": {
            "gem-2-sapphire-4": {
              "tier": 2,
              "cost": {
                "ruby": 4,
                "emerald": 2,
                "pearl": 2
              },
              "bonus": "sapphire",
              "points": 3
            },
            "gem-3-sapphire-2": {
              "tier": 3,
              "cost": {
                "sapphire": 3,
                "ruby": 3,
                "emerald": 3,
                "onyx": 3
              },
              "bonus": "sapphire",
              "points": 4
            },
            "gem-3-ruby-0": {
              "tier": 3,
              "cost": {
                "emerald": 3,
                "onyx": 3,
                "pearl": 5
              },
              "bonus": "ruby",
              "points": 4
            },
            "gem-3-pearl-2": {
              "tier": 3,
              "cost": {
                "pearl": 3,
                "sapphire": 3,
                "ruby": 3,
                "emerald": 3
              },
              "bonus": "pearl",
              "points": 4
            },
            "gem-1-ruby-3": {
              "tier": 1,
              "cost": {
                "ruby": 1,
                "emerald": 1,
                "onyx": 1,
                "pearl": 1,
                "sapphire": 1
              },
              "bonus": "ruby",
              "points": 1
            },
            "gem-2-pearl-5": {
              "tier": 2,
              "cost": {
                "pearl": 1,
                "sapphire": 1,
                "ruby": 4,
                "emerald": 1,
                "onyx": 1
              },
              "bonus": "pearl",
              "points": 2
            },
            "gem-3-ruby-1": {
              "tier": 3,
              "cost": {
                "onyx": 7,
                "sapphire": 3
              },
              "bonus": "ruby",
              "points": 5
            },
            "gem-1-pearl-5": {
              "tier": 1,
              "cost": {
                "sapphire": 2,
                "ruby": 2,
                "onyx": 1
              },
              "bonus": "pearl",
              "points": 1
            },
            "gem-2-ruby-3": {
              "tier": 2,
              "cost": {
                "ruby": 2,
                "emerald": 2,
                "onyx": 2,
                "pearl": 2
              },
              "bonus": "ruby",
              "points": 2
            },
            "gem-1-pearl-1": {
              "tier": 1,
              "cost": {
                "ruby": 2,
                "emerald": 1,
                "onyx": 1
              },
              "bonus": "pearl",
              "points": 0
            },
            "gem-2-emerald-0": {
              "tier": 2,
              "cost": {
                "onyx": 2,
                "pearl": 3,
                "sapphire": 2
              },
              "bonus": "emerald",
              "points": 2
            },
            "gem-1-ruby-2": {
              "tier": 1,
              "cost": {
                "emerald": 2,
                "pearl": 2
              },
              "bonus": "ruby",
              "points": 0
            }
          },
          "patron_costs": {
            "patron-0": {
              "pearl": 3,
              "sapphire": 3,
              "ruby": 3
            },
            "patron-9": {
              "ruby": 3,
              "emerald": 3,
              "onyx": 3
            },
            "patron-6": {
              "sapphire": 3,
              "ruby": 3,
              "emerald": 3
            },
            "patron-3": {
              "pearl": 3,
              "ruby": 3,
              "emerald": 3
            },
            "patron-8": {
              "sapphire": 3,
              "emerald": 3,
              "onyx": 3
            }
          },
          "final_round": false,
          "purchase_quotes": {},
          "return_count": 0,
          "reservation_limit": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Checkers · minimum seats",
    "screen": {
      "id": "7e83b265-fa4c-5b5d-9b7e-faf41fd868ef",
      "name": "Living room",
      "code": "482913",
      "game_id": "checkers",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "194a5152-7f2f-5390-a3aa-fc3f45a5e916",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "checkers",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "A8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "B8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "C8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "D8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "E8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "F8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "G8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "H8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "A7",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "B7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "C7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "D7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "E7",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "F7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "G7",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "H7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "A6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "B6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "C6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "D6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "E6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "F6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "G6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "H6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "A5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "B5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "C5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "D5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "E5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "F5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "G5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "H5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "A4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "B4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "C4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "D4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "36",
            "label": "E4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "37",
            "label": "F4",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "38",
            "label": "G4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "39",
            "label": "H4",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "40",
            "label": "A3",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "41",
            "label": "B3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "42",
            "label": "C3",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "43",
            "label": "D3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "44",
            "label": "E3",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "45",
            "label": "F3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "46",
            "label": "G3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "47",
            "label": "H3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "48",
            "label": "A2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "49",
            "label": "B2",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "50",
            "label": "C2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "51",
            "label": "D2",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "52",
            "label": "E2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "53",
            "label": "F2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "54",
            "label": "G2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "55",
            "label": "H2",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "56",
            "label": "A1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "57",
            "label": "B1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "58",
            "label": "C1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "59",
            "label": "D1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "60",
            "label": "E1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "61",
            "label": "F1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "62",
            "label": "G1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "63",
            "label": "H1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "You play Coral. A capture is available, so you must jump.",
        "actions": [],
        "winners": [],
        "detail": {
          "rows": 8,
          "columns": 8,
          "draw": false,
          "last_move": 28,
          "outcome_reason": null,
          "winning_cells": [],
          "last_from": 19,
          "last_captured": null,
          "forced": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Checkers · maximum seats",
    "screen": {
      "id": "455650a8-b20d-5d9c-a310-9c56da7ef874",
      "name": "Living room",
      "code": "482913",
      "game_id": "checkers",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "194a5152-7f2f-5390-a3aa-fc3f45a5e916",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "checkers",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "A8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "B8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "C8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "D8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "E8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "F8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "G8",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "H8",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "A7",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "B7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "C7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "D7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "E7",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "F7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "G7",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "H7",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "A6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "B6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "C6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "D6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "E6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "F6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "G6",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "H6",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "A5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "B5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "C5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "D5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "E5",
            "color": "ivory",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "F5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "G5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "H5",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "A4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "B4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "C4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "D4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "36",
            "label": "E4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "37",
            "label": "F4",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "38",
            "label": "G4",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "39",
            "label": "H4",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "40",
            "label": "A3",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "41",
            "label": "B3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "42",
            "label": "C3",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "43",
            "label": "D3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "44",
            "label": "E3",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "45",
            "label": "F3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "46",
            "label": "G3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "47",
            "label": "H3",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "48",
            "label": "A2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "49",
            "label": "B2",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "50",
            "label": "C2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "51",
            "label": "D2",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "52",
            "label": "E2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "53",
            "label": "F2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "54",
            "label": "G2",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "55",
            "label": "H2",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "56",
            "label": "A1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "57",
            "label": "B1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "58",
            "label": "C1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "59",
            "label": "D1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "60",
            "label": "E1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "61",
            "label": "F1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "62",
            "label": "G1",
            "color": "coral",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "63",
            "label": "H1",
            "color": "empty",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "You play Coral. A capture is available, so you must jump.",
        "actions": [],
        "winners": [],
        "detail": {
          "rows": 8,
          "columns": 8,
          "draw": false,
          "last_move": 28,
          "outcome_reason": null,
          "winning_cells": [],
          "last_from": 19,
          "last_captured": null,
          "forced": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Mancala · minimum seats",
    "screen": {
      "id": "7bb00e5e-56c7-5988-b915-81e535a07ef4",
      "name": "Living room",
      "code": "482913",
      "game_id": "mancala",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "e39a8aa1-62eb-5dd7-bfca-2f53166a1bb3",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "mancala",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 2,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Pit 1",
            "color": "sage",
            "subtitle": "",
            "value": "6",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Pit 2",
            "color": "sage",
            "subtitle": "",
            "value": "6",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Pit 3",
            "color": "sage",
            "subtitle": "",
            "value": "5",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Pit 4",
            "color": "sage",
            "subtitle": "",
            "value": "5",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Pit 5",
            "color": "sage",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Pit 6",
            "color": "sage",
            "subtitle": "",
            "value": "0",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Store",
            "color": "sage",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Pit 1",
            "color": "ochre",
            "subtitle": "",
            "value": "0",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Pit 2",
            "color": "ochre",
            "subtitle": "",
            "value": "7",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Pit 3",
            "color": "ochre",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Pit 4",
            "color": "ochre",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Pit 5",
            "color": "ochre",
            "subtitle": "",
            "value": "0",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Pit 6",
            "color": "ochre",
            "subtitle": "",
            "value": "8",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Store",
            "color": "ochre",
            "subtitle": "",
            "value": "4",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose one of your pits to sow its seeds.",
        "actions": [],
        "winners": [],
        "detail": {
          "draw": false,
          "last_move": 4,
          "last_source": 11,
          "last_capture": null,
          "sweep": null,
          "previews": {
            "0": {
              "landing": 6,
              "captures": 0,
              "extra_turn": true
            },
            "1": {
              "landing": 7,
              "captures": 0,
              "extra_turn": false
            },
            "2": {
              "landing": 7,
              "captures": 0,
              "extra_turn": false
            },
            "3": {
              "landing": 8,
              "captures": 0,
              "extra_turn": false
            },
            "4": {
              "landing": 5,
              "captures": 0,
              "extra_turn": false
            }
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Mancala · maximum seats",
    "screen": {
      "id": "459b0b46-fad3-5f74-9d6f-e35195a6cda0",
      "name": "Living room",
      "code": "482913",
      "game_id": "mancala",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "e39a8aa1-62eb-5dd7-bfca-2f53166a1bb3",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "mancala",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 2,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Pit 1",
            "color": "sage",
            "subtitle": "",
            "value": "6",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Pit 2",
            "color": "sage",
            "subtitle": "",
            "value": "6",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Pit 3",
            "color": "sage",
            "subtitle": "",
            "value": "5",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Pit 4",
            "color": "sage",
            "subtitle": "",
            "value": "5",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Pit 5",
            "color": "sage",
            "subtitle": "",
            "value": "1",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Pit 6",
            "color": "sage",
            "subtitle": "",
            "value": "0",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Store",
            "color": "sage",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Pit 1",
            "color": "ochre",
            "subtitle": "",
            "value": "0",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Pit 2",
            "color": "ochre",
            "subtitle": "",
            "value": "7",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Pit 3",
            "color": "ochre",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Pit 4",
            "color": "ochre",
            "subtitle": "",
            "value": "2",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Pit 5",
            "color": "ochre",
            "subtitle": "",
            "value": "0",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Pit 6",
            "color": "ochre",
            "subtitle": "",
            "value": "8",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Store",
            "color": "ochre",
            "subtitle": "",
            "value": "4",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose one of your pits to sow its seeds.",
        "actions": [],
        "winners": [],
        "detail": {
          "draw": false,
          "last_move": 4,
          "last_source": 11,
          "last_capture": null,
          "sweep": null,
          "previews": {
            "0": {
              "landing": 6,
              "captures": 0,
              "extra_turn": true
            },
            "1": {
              "landing": 7,
              "captures": 0,
              "extra_turn": false
            },
            "2": {
              "landing": 7,
              "captures": 0,
              "extra_turn": false
            },
            "3": {
              "landing": 8,
              "captures": 0,
              "extra_turn": false
            },
            "4": {
              "landing": 5,
              "captures": 0,
              "extra_turn": false
            }
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Flip 7 · minimum seats",
    "screen": {
      "id": "c010d5cb-ead5-5e2b-95b1-273259470f25",
      "name": "Living room",
      "code": "482913",
      "game_id": "flip-7",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "e7dee5e8-efeb-5316-a636-d7076b86bd5a",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "flip-7",
        "phase": "playing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 9,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-10-2",
                "label": "10",
                "color": "yellow",
                "subtitle": "",
                "value": "10",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 2,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-9-2",
                "label": "9",
                "color": "yellow",
                "subtitle": "",
                "value": "9",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "n-12-0",
                "label": "12",
                "color": "yellow",
                "subtitle": "",
                "value": "12",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 1,
            "score": 14,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-10-8",
                "label": "10",
                "color": "yellow",
                "subtitle": "",
                "value": "10",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 86,
        "pot": 0,
        "message": "Hit to flip another card, or stay to bank 10. A repeated 10 busts you.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 2,
          "status": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": "active",
            "a90ad487-497e-590b-9a11-fe09c15b89b2": "active",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": "active"
          },
          "round_scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 9,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 4,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 14
          },
          "at_risk": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 10,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 21,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 10
          },
          "pending_card": "",
          "dealer": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "effects": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Flip 7 · maximum seats",
    "screen": {
      "id": "537a628b-b0e3-544c-9f12-ecc62ef14569",
      "name": "Living room",
      "code": "482913",
      "game_id": "flip-7",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 10,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "e7dee5e8-efeb-5316-a636-d7076b86bd5a",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "flip-7",
        "phase": "playing",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-9-0",
                "label": "9",
                "color": "yellow",
                "subtitle": "",
                "value": "9",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-4-3",
                "label": "4",
                "color": "yellow",
                "subtitle": "",
                "value": "4",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-2-0",
                "label": "2",
                "color": "yellow",
                "subtitle": "",
                "value": "2",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "n-7-2",
                "label": "7",
                "color": "yellow",
                "subtitle": "",
                "value": "7",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": true,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-12-8",
                "label": "12",
                "color": "yellow",
                "subtitle": "",
                "value": "12",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-9-2",
                "label": "9",
                "color": "yellow",
                "subtitle": "",
                "value": "9",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "n-8-5",
                "label": "8",
                "color": "yellow",
                "subtitle": "",
                "value": "8",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-10-8",
                "label": "10",
                "color": "yellow",
                "subtitle": "",
                "value": "10",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "n-11-0",
                "label": "11",
                "color": "yellow",
                "subtitle": "",
                "value": "11",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-10-2",
                "label": "10",
                "color": "yellow",
                "subtitle": "",
                "value": "10",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-12-0",
                "label": "12",
                "color": "yellow",
                "subtitle": "",
                "value": "12",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-9-8",
                "label": "9",
                "color": "yellow",
                "subtitle": "",
                "value": "9",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "n-6-0",
                "label": "6",
                "color": "yellow",
                "subtitle": "",
                "value": "6",
                "suit": "✦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 81,
        "pot": 0,
        "message": "Hit to flip another card, or stay to bank 10. A repeated 10 busts you.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "status": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": "stayed",
            "a90ad487-497e-590b-9a11-fe09c15b89b2": "stayed",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": "active",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": "stayed",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": "active",
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": "active",
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": "active",
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": "active",
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": "active",
            "bot:1db25f2e864b5b708c321a20b7dadce6": "active"
          },
          "round_scores": {},
          "at_risk": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 9,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 4,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 9,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 12,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 17,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 21,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 10,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 12,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 9,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 6
          },
          "pending_card": "",
          "dealer": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "effects": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Trio · minimum seats",
    "screen": {
      "id": "2cecf18b-11b2-551b-a0b2-7067c969d736",
      "name": "Living room",
      "code": "482913",
      "game_id": "trio",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "72024a0e-9a27-5a99-81bb-c9efb6cf04da",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "trio",
        "phase": "revealing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "table-slot-0",
            "label": "Table position 1",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-1",
            "label": "Table position 2",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-2",
            "label": "Table position 3",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-3",
            "label": "Table position 4",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-4",
            "label": "Table position 5",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-5",
            "label": "Table position 6",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-6",
            "label": "Table position 7",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-7",
            "label": "Table position 8",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-8",
            "label": "Table position 9",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Reveal a table card, or ask any player for their lowest or highest card. You can ask yourself too.",
        "actions": [],
        "winners": [],
        "detail": {
          "revealed": [],
          "failed": true
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Trio · maximum seats",
    "screen": {
      "id": "2e7c6679-ca72-59ff-a3f1-c2b50750820f",
      "name": "Living room",
      "code": "482913",
      "game_id": "trio",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "72024a0e-9a27-5a99-81bb-c9efb6cf04da",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "trio",
        "phase": "revealing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 5,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "table-slot-0",
            "label": "Table position 1",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-1",
            "label": "Table position 2",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-2",
            "label": "Table position 3",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-3",
            "label": "Table position 4",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-4",
            "label": "Table position 5",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "table-slot-5",
            "label": "Table position 6",
            "color": "neutral",
            "subtitle": "",
            "value": "?",
            "suit": "hidden",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Reveal a table card, or ask any player for their lowest or highest card. You can ask yourself too.",
        "actions": [],
        "winners": [],
        "detail": {
          "revealed": [],
          "failed": true
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Azul · minimum seats",
    "screen": {
      "id": "a93bfa57-0114-5e93-96b7-88216a6ccaeb",
      "name": "Living room",
      "code": "482913",
      "game_id": "azul",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "689ef24e-546b-53a6-9af1-74f30486d696",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "azul",
        "phase": "drafting",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 80,
        "pot": 0,
        "message": "Take every tile of one colour from a factory or the centre.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "factories": [
            [
              "white",
              "yellow",
              "blue",
              "blue"
            ],
            [],
            [],
            [
              "yellow",
              "red",
              "blue",
              "yellow"
            ],
            [
              "black",
              "red",
              "blue",
              "blue"
            ]
          ],
          "center": [
            "black",
            "blue",
            "yellow",
            "yellow"
          ],
          "marker": false,
          "draft": [],
          "lines": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              [],
              [],
              [],
              [],
              [
                "red",
                "red",
                "red"
              ]
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [
              [],
              [],
              [],
              [],
              [
                "black"
              ]
            ]
          },
          "walls": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ]
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ]
            ]
          },
          "floors": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              "first"
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": []
          },
          "starter": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "last_scores": {}
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Azul · maximum seats",
    "screen": {
      "id": "35245f0d-6879-58d9-8bb2-d0fb51e40715",
      "name": "Living room",
      "code": "482913",
      "game_id": "azul",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 4,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "689ef24e-546b-53a6-9af1-74f30486d696",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "azul",
        "phase": "drafting",
        "current_player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 64,
        "pot": 0,
        "message": "Take every tile of one colour from a factory or the centre.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "factories": [
            [
              "white",
              "yellow",
              "blue",
              "blue"
            ],
            [
              "black",
              "yellow",
              "red",
              "red"
            ],
            [
              "black",
              "red",
              "blue",
              "yellow"
            ],
            [
              "yellow",
              "red",
              "blue",
              "yellow"
            ],
            [
              "black",
              "red",
              "blue",
              "blue"
            ],
            [
              "white",
              "black",
              "red",
              "white"
            ],
            [],
            [
              "yellow",
              "blue",
              "red",
              "yellow"
            ],
            []
          ],
          "center": [
            "black",
            "red",
            "yellow",
            "black",
            "yellow"
          ],
          "marker": false,
          "draft": [],
          "lines": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              [],
              [
                "blue"
              ],
              [],
              [],
              []
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [
              [],
              [
                "red"
              ],
              [],
              [],
              []
            ],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [
              [],
              [],
              [],
              [],
              [
                "white"
              ]
            ],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": [
              [],
              [],
              [],
              [],
              []
            ]
          },
          "walls": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ]
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ]
            ],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ]
            ],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": [
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ],
              [
                null,
                null,
                null,
                null,
                null
              ]
            ]
          },
          "floors": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [
              "first"
            ],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": []
          },
          "starter": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "last_scores": {}
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Spill or Chill · minimum seats",
    "screen": {
      "id": "dbaed74b-cf85-5b37-b1cd-ebb45a3c90bd",
      "name": "Living room",
      "code": "482913",
      "game_id": "spill-or-chill",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "72d0e8e0-a879-54ef-9dc7-e1f264668062",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "spill-or-chill",
        "phase": "answer",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Answer aloud and Spill, or keep it to yourself and Chill (+1 either way). Pass scores nothing.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "spill-or-chill",
          "round": 4,
          "rounds": 6,
          "spotlight": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "prompt": "What is the least mysterious thing you have treated like a mystery?",
          "options": [],
          "submitted": [],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Spill or Chill · maximum seats",
    "screen": {
      "id": "84096eae-367c-5847-9384-85214109b265",
      "name": "Living room",
      "code": "482913",
      "game_id": "spill-or-chill",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 16,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "72d0e8e0-a879-54ef-9dc7-e1f264668062",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "spill-or-chill",
        "phase": "answer",
        "current_player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Answer aloud and Spill, or keep it to yourself and Chill (+1 either way). Pass scores nothing.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "spill-or-chill",
          "round": 4,
          "rounds": 32,
          "spotlight": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "prompt": "What is the least mysterious thing you have treated like a mystery?",
          "options": [],
          "submitted": [],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Most Likely · minimum seats",
    "screen": {
      "id": "4b7e51ad-4d32-5bde-b9ee-7199714dfb20",
      "name": "Living room",
      "code": "482913",
      "game_id": "most-likely",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "0299d923-6357-5fc8-aa73-d22010f7e84b",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "most-likely",
        "phase": "vote",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Vote in secret for one friend, or pass. Votes reveal together.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "most-likely",
          "round": 2,
          "rounds": 6,
          "spotlight": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "prompt": "Who is most likely to turn a minor errand into a memorable side quest?",
          "options": [],
          "submitted": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Most Likely · maximum seats",
    "screen": {
      "id": "74bdd910-0aed-5576-9f0f-e09728164e16",
      "name": "Living room",
      "code": "482913",
      "game_id": "most-likely",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 16,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "0299d923-6357-5fc8-aa73-d22010f7e84b",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "most-likely",
        "phase": "vote",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Vote in secret for one friend, or pass. Votes reveal together.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "most-likely",
          "round": 1,
          "rounds": 32,
          "spotlight": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "prompt": "Who is most likely to find a hidden room in a house they have visited for years?",
          "options": [],
          "submitted": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "1413b379-1a46-524c-9bde-13bac0c8a3f6"
          ],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Hot Seat · minimum seats",
    "screen": {
      "id": "7f188a74-a7f9-5a5a-be0e-4746f948a3dd",
      "name": "Living room",
      "code": "482913",
      "game_id": "hot-seat",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "7e3844ed-9a4b-5ebc-ad7d-2fb9603de5b4",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "hot-seat",
        "phase": "predict",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Lock in your secret pick. Everything reveals together.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "hot-seat",
          "round": 2,
          "rounds": 6,
          "spotlight": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "prompt": "Pick a ridiculous luxury:",
          "options": [
            "Fresh hotel sheets every evening",
            "A personal dessert consultant"
          ],
          "submitted": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Hot Seat · maximum seats",
    "screen": {
      "id": "a0754076-b892-5257-b764-1ceb5abe707d",
      "name": "Living room",
      "code": "482913",
      "game_id": "hot-seat",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 16,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "7e3844ed-9a4b-5ebc-ad7d-2fb9603de5b4",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "hot-seat",
        "phase": "predict",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Lock in your secret pick. Everything reveals together.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "hot-seat",
          "round": 1,
          "rounds": 32,
          "spotlight": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "prompt": "Pick a very minor magical gift:",
          "options": [
            "Never lose your keys again",
            "Always choose the fastest queue"
          ],
          "submitted": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "1413b379-1a46-524c-9bde-13bac0c8a3f6"
          ],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Would you rather · minimum seats",
    "screen": {
      "id": "1d015fa0-0819-5df6-8922-b73e8647df97",
      "name": "Living room",
      "code": "482913",
      "game_id": "would-you-rather",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "4b51841d-87aa-5f00-a1ac-e1b5dfb6c9e6",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "would-you-rather",
        "phase": "pick",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Pick A or B in secret, and guess which side most of the room picks.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "would-you-rather",
          "round": 2,
          "rounds": 6,
          "spotlight": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "prompt": "Would you rather…",
          "options": [
            "Learn a classical dance form",
            "Learn a martial art"
          ],
          "submitted": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Would you rather · maximum seats",
    "screen": {
      "id": "a48f7d79-9709-52c4-bb39-d768673b0237",
      "name": "Living room",
      "code": "482913",
      "game_id": "would-you-rather",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 16,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "4b51841d-87aa-5f00-a1ac-e1b5dfb6c9e6",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "would-you-rather",
        "phase": "pick",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Pick A or B in secret, and guess which side most of the room picks.",
        "actions": [],
        "winners": [],
        "detail": {
          "mode": "would-you-rather",
          "round": 1,
          "rounds": 32,
          "spotlight": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "prompt": "Would you rather…",
          "options": [
            "Always find the TV remote instantly",
            "Always find a charger nearby"
          ],
          "submitted": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "1413b379-1a46-524c-9bde-13bac0c8a3f6"
          ],
          "own_choice": null,
          "result": null,
          "sip_prompts": false
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "The Gang · minimum seats",
    "screen": {
      "id": "7f5bc829-834a-5a2e-8dbf-53dbc1085966",
      "name": "Living room",
      "code": "482913",
      "game_id": "the-gang",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "024e7174-2571-5f18-8f45-b585fe9500f6",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "the-gang",
        "phase": "chips",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 46,
        "pot": 0,
        "message": "Take, swap or return chips until everyone holds one.",
        "actions": [],
        "winners": [],
        "detail": {
          "heist": 1,
          "street": 0,
          "vaults": 0,
          "alarms": 0,
          "chips": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 2,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": null,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 3
          },
          "history": [],
          "revealed": [],
          "last_success": null,
          "own_hand_name": null,
          "decision_mode": "simultaneous",
          "taken_chips": {
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "by": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
              "rank": 3
            }
          },
          "pending_players": [
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "hand_names": {},
          "hand_evaluations": {},
          "declared_order": [],
          "evaluated_order": [],
          "inversions": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "The Gang · maximum seats",
    "screen": {
      "id": "c609f350-ca88-50ca-9dfb-f24582df6b04",
      "name": "Living room",
      "code": "482913",
      "game_id": "the-gang",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "024e7174-2571-5f18-8f45-b585fe9500f6",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "the-gang",
        "phase": "chips",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              null,
              null
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 40,
        "pot": 0,
        "message": "Take, swap or return chips until everyone holds one.",
        "actions": [],
        "winners": [],
        "detail": {
          "heist": 1,
          "street": 0,
          "vaults": 0,
          "alarms": 0,
          "chips": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 5,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": null,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 6,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 3,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": null,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": null
          },
          "history": [],
          "revealed": [],
          "last_success": null,
          "own_hand_name": null,
          "decision_mode": "simultaneous",
          "taken_chips": {
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "by": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
              "rank": 6
            }
          },
          "pending_players": [
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "1413b379-1a46-524c-9bde-13bac0c8a3f6"
          ],
          "hand_names": {},
          "hand_evaluations": {},
          "declared_order": [],
          "evaluated_order": [],
          "inversions": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "6 nimmt! · minimum seats",
    "screen": {
      "id": "df5ec25a-d0cb-5a5f-a35a-e3a1072df30b",
      "name": "Living room",
      "code": "482913",
      "game_id": "six-nimmt",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "956ad4d5-13c3-54bc-a691-6a5fbe05270d",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "six-nimmt",
        "phase": "selecting",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 8,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 8,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 80,
        "pot": 0,
        "message": "Choose one number to lock. Locked numbers stay secret until everyone has chosen, then resolve from lowest to highest.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "trick": 3,
          "rows": [
            [
              {
                "id": "number-104",
                "label": "104 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "104",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            [
              {
                "id": "number-2",
                "label": "2 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "2",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "number-10",
                "label": "10 (3 penalty points)",
                "color": "yellow",
                "subtitle": "3",
                "value": "10",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            [
              {
                "id": "number-20",
                "label": "20 (3 penalty points)",
                "color": "yellow",
                "subtitle": "3",
                "value": "20",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "number-32",
                "label": "32 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "32",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "number-95",
                "label": "95 (2 penalty points)",
                "color": "blue",
                "subtitle": "2",
                "value": "95",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            [
              {
                "id": "number-38",
                "label": "38 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "38",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "number-98",
                "label": "98 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "98",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ]
          ],
          "row_penalties": [
            1,
            4,
            6,
            2
          ],
          "selected_players": [],
          "own_selection": null,
          "revealed": [],
          "round_penalties": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0
          },
          "total_penalties": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0
          },
          "round_scores": {},
          "pending_player": null,
          "resolution": [],
          "unresolved": [],
          "decision_mode": "simultaneous",
          "pending_players": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ]
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "6 nimmt! · maximum seats",
    "screen": {
      "id": "2ce55a9a-5f91-5965-8850-bb122868d37f",
      "name": "Living room",
      "code": "482913",
      "game_id": "six-nimmt",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 10,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "956ad4d5-13c3-54bc-a691-6a5fbe05270d",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "six-nimmt",
        "phase": "selecting",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 10,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 10,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 10,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 10,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose one number to lock. Locked numbers stay secret until everyone has chosen, then resolve from lowest to highest.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "trick": 1,
          "rows": [
            [
              {
                "id": "number-77",
                "label": "77 (5 penalty points)",
                "color": "red",
                "subtitle": "5",
                "value": "77",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            [
              {
                "id": "number-68",
                "label": "68 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "68",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            [
              {
                "id": "number-16",
                "label": "16 (1 penalty point)",
                "color": "green",
                "subtitle": "1",
                "value": "16",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            [
              {
                "id": "number-33",
                "label": "33 (5 penalty points)",
                "color": "red",
                "subtitle": "5",
                "value": "33",
                "suit": "",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ]
          ],
          "row_penalties": [
            5,
            1,
            1,
            5
          ],
          "selected_players": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "1413b379-1a46-524c-9bde-13bac0c8a3f6"
          ],
          "own_selection": null,
          "revealed": [],
          "round_penalties": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0
          },
          "total_penalties": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0
          },
          "round_scores": {},
          "pending_player": null,
          "resolution": [],
          "unresolved": [],
          "decision_mode": "simultaneous",
          "pending_players": [
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "bot:1db25f2e864b5b708c321a20b7dadce6"
          ]
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Sea Salt & Paper · minimum seats",
    "screen": {
      "id": "ee4c7116-26af-5949-98bc-6d3990405593",
      "name": "Living room",
      "code": "482913",
      "game_id": "sea-salt-paper",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "bad78f1f-8e02-5e8c-8713-ab67b8a955a6",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "sea-salt-paper",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 54,
        "pot": 0,
        "message": "Play any duos you want, then finish your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "target": 40,
          "caller": null,
          "protected": [],
          "pile_counts": [
            0,
            1
          ],
          "discard_tops": [
            null,
            {
              "id": "paper-shark-navy-0",
              "label": "Shark · Navy",
              "color": "navy",
              "subtitle": "With swimmer · Steal a card",
              "value": "Shark",
              "suit": "shark",
              "colors": [],
              "effect": "",
              "set_name": null,
              "set_size": null,
              "rent_ladder": []
            }
          ],
          "private_options": [],
          "own_points": 0,
          "own_bonus": 0,
          "round_result": {},
          "instant_mermaids": null,
          "ending_consequences": {
            "stop": "End the round: everyone scores their card points now (you: 0). No color bonus.",
            "last_chance": "Your hand is revealed and protected; each opponent takes one final turn. If no one ends with more than your 0 card points, you score 0 (0 + color bonus 0) and the others score only their color bonus. Otherwise you score only your color bonus (0) and they score their card points. If the stock runs out at the end of a final turn, the round scores no points.",
            "end_turn": "Pass play to the next player."
          },
          "protected_points": {},
          "crab_pile": null,
          "last_round": null,
          "private_events": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Sea Salt & Paper · maximum seats",
    "screen": {
      "id": "71c85beb-25d0-54e5-af7e-13282a82b49b",
      "name": "Living room",
      "code": "482913",
      "game_id": "sea-salt-paper",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 4,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "bad78f1f-8e02-5e8c-8713-ab67b8a955a6",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "sea-salt-paper",
        "phase": "playing",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 54,
        "pot": 0,
        "message": "Play any duos you want, then finish your turn.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 1,
          "target": 30,
          "caller": null,
          "protected": [],
          "pile_counts": [
            0,
            1
          ],
          "discard_tops": [
            null,
            {
              "id": "paper-shark-navy-0",
              "label": "Shark · Navy",
              "color": "navy",
              "subtitle": "With swimmer · Steal a card",
              "value": "Shark",
              "suit": "shark",
              "colors": [],
              "effect": "",
              "set_name": null,
              "set_size": null,
              "rent_ladder": []
            }
          ],
          "private_options": [],
          "own_points": 0,
          "own_bonus": 0,
          "round_result": {},
          "instant_mermaids": null,
          "ending_consequences": {
            "stop": "End the round: everyone scores their card points now (you: 0). No color bonus.",
            "last_chance": "Your hand is revealed and protected; each opponent takes one final turn. If no one ends with more than your 0 card points, you score 0 (0 + color bonus 0) and the others score only their color bonus. Otherwise you score only your color bonus (0) and they score their card points. If the stock runs out at the end of a final turn, the round scores no points.",
            "end_turn": "Pass play to the next player."
          },
          "protected_points": {},
          "crab_pile": null,
          "last_round": null,
          "private_events": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "boop. · minimum seats",
    "screen": {
      "id": "d67d4fa4-ef99-5319-a734-2a40712ce696",
      "name": "Living room",
      "code": "482913",
      "game_id": "boop",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "b98bbe70-d32d-5a11-a2cd-86926cb71126",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "boop",
        "phase": "placing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 3,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Empty A1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Kitten at B1",
            "color": "blue",
            "subtitle": "",
            "value": "kitten",
            "suit": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Empty C1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Empty D1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Empty E1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Empty F1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Empty A2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Empty B2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Empty C2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Kitten at D2",
            "color": "coral",
            "subtitle": "",
            "value": "kitten",
            "suit": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Empty E2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Empty F2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Empty A3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Empty B3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Empty C3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Empty D3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Empty E3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Empty F3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Empty A4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Empty B4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Empty C4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Empty D4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Empty E4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Kitten at F4",
            "color": "blue",
            "subtitle": "",
            "value": "kitten",
            "suit": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Empty A5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "Empty B5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "Empty C5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "Kitten at D5",
            "color": "blue",
            "subtitle": "",
            "value": "kitten",
            "suit": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "Empty E5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "Empty F5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "Empty A6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "Empty B6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "Empty C6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "Empty D6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "Empty E6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "Kitten at F6",
            "color": "coral",
            "subtitle": "",
            "value": "kitten",
            "suit": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose an available piece and an empty square.",
        "actions": [],
        "winners": [],
        "detail": {
          "pools": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "kitten": 6,
              "cat": 0
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "kitten": 5,
              "cat": 0
            }
          },
          "retired": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0
          },
          "reserve": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 8,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 8
          },
          "last_move": 27,
          "last_pushes": [
            {
              "from": 32,
              "to": -1,
              "owner": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "kind": "kitten"
            }
          ],
          "moves": 6,
          "last_graduation": null,
          "outcome_reason": null,
          "winning_cells": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "boop. · maximum seats",
    "screen": {
      "id": "c9934e73-636a-5f6e-9258-347276c724e6",
      "name": "Living room",
      "code": "482913",
      "game_id": "boop",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "b98bbe70-d32d-5a11-a2cd-86926cb71126",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "boop",
        "phase": "placing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 3,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "0",
            "label": "Empty A1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "1",
            "label": "Kitten at B1",
            "color": "blue",
            "subtitle": "",
            "value": "kitten",
            "suit": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "2",
            "label": "Empty C1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3",
            "label": "Empty D1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "4",
            "label": "Empty E1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "5",
            "label": "Empty F1",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "6",
            "label": "Empty A2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "7",
            "label": "Empty B2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8",
            "label": "Empty C2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "9",
            "label": "Kitten at D2",
            "color": "coral",
            "subtitle": "",
            "value": "kitten",
            "suit": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "10",
            "label": "Empty E2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "11",
            "label": "Empty F2",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "12",
            "label": "Empty A3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "13",
            "label": "Empty B3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "14",
            "label": "Empty C3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "15",
            "label": "Empty D3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "16",
            "label": "Empty E3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "17",
            "label": "Empty F3",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "18",
            "label": "Empty A4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "19",
            "label": "Empty B4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "20",
            "label": "Empty C4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "21",
            "label": "Empty D4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "22",
            "label": "Empty E4",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "23",
            "label": "Kitten at F4",
            "color": "blue",
            "subtitle": "",
            "value": "kitten",
            "suit": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "24",
            "label": "Empty A5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "25",
            "label": "Empty B5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "26",
            "label": "Empty C5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "27",
            "label": "Kitten at D5",
            "color": "blue",
            "subtitle": "",
            "value": "kitten",
            "suit": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "28",
            "label": "Empty E5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "29",
            "label": "Empty F5",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "30",
            "label": "Empty A6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "31",
            "label": "Empty B6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "32",
            "label": "Empty C6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "33",
            "label": "Empty D6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "34",
            "label": "Empty E6",
            "color": "neutral",
            "subtitle": "",
            "value": "",
            "suit": "",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "35",
            "label": "Kitten at F6",
            "color": "coral",
            "subtitle": "",
            "value": "kitten",
            "suit": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Choose an available piece and an empty square.",
        "actions": [],
        "winners": [],
        "detail": {
          "pools": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": {
              "kitten": 6,
              "cat": 0
            },
            "a90ad487-497e-590b-9a11-fe09c15b89b2": {
              "kitten": 5,
              "cat": 0
            }
          },
          "retired": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0
          },
          "reserve": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 8,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 8
          },
          "last_move": 27,
          "last_pushes": [
            {
              "from": 32,
              "to": -1,
              "owner": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "kind": "kitten"
            }
          ],
          "moves": 6,
          "last_graduation": null,
          "outcome_reason": null,
          "winning_cells": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Shithead · minimum seats",
    "screen": {
      "id": "335a9ee5-246f-5844-83d3-a49eacd7b746",
      "name": "Living room",
      "code": "482913",
      "game_id": "shithead",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "2a006929-11f3-53c8-91ec-c13331a460e8",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "shithead",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TS:0",
                "label": "10 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "10",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "AS:0",
                "label": "A ♠",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KH:0",
                "label": "K ♥",
                "color": "red",
                "subtitle": "",
                "value": "K",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "2S:0",
                "label": "2 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "2",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JC:0",
                "label": "J ♣",
                "color": "ink",
                "subtitle": "",
                "value": "J",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "6H:0",
                "label": "6 ♥",
                "color": "red",
                "subtitle": "",
                "value": "6",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "3D:0",
            "label": "3 ♦",
            "color": "red",
            "subtitle": "",
            "value": "3",
            "suit": "♦",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "3H:0",
            "label": "3 ♥",
            "color": "red",
            "subtitle": "",
            "value": "3",
            "suit": "♥",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "8S:0",
            "label": "8 ♠",
            "color": "ink",
            "subtitle": "",
            "value": "8",
            "suit": "♠",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          },
          {
            "id": "AC:0",
            "label": "A ♣",
            "color": "ink",
            "subtitle": "",
            "value": "A",
            "suit": "♣",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": {
          "id": "AC:0",
          "label": "A ♣",
          "color": "ink",
          "subtitle": "",
          "value": "A",
          "suit": "♣",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 30,
        "pot": 0,
        "message": "Match or beat A (or play a 2 or 10) from your hand, or take the pile.",
        "actions": [],
        "winners": [],
        "detail": {
          "stages": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": "hand",
            "a90ad487-497e-590b-9a11-fe09c15b89b2": "hand"
          },
          "hand_counts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 3,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 3
          },
          "hidden_slots": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              true,
              true,
              true
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [
              true,
              true,
              true
            ]
          },
          "pile_count": 4,
          "burned_count": 0,
          "comparison_rank": "A",
          "low_required": false,
          "settings": {
            "seven_low": false,
            "transparent_three": false
          },
          "finish_order": [],
          "loser": null,
          "last_play": {
            "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "type": "play",
            "count": 1,
            "burned": 0,
            "cards": [
              {
                "id": "AC:0",
                "label": "A ♣",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ]
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Shithead · maximum seats",
    "screen": {
      "id": "bedd6f53-897a-5594-ac90-90f3eed71496",
      "name": "Living room",
      "code": "482913",
      "game_id": "shithead",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 5,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "2a006929-11f3-53c8-91ec-c13331a460e8",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "shithead",
        "phase": "playing",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "AC:0",
                "label": "A ♣",
                "color": "ink",
                "subtitle": "",
                "value": "A",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JC:0",
                "label": "J ♣",
                "color": "ink",
                "subtitle": "",
                "value": "J",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "8S:0",
                "label": "8 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TC:0",
                "label": "10 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "10",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2H:0",
                "label": "2 ♥",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QH:0",
                "label": "Q ♥",
                "color": "red",
                "subtitle": "",
                "value": "Q",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TD:0",
                "label": "10 ♦",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "2D:0",
                "label": "2 ♦",
                "color": "red",
                "subtitle": "",
                "value": "2",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "KS:0",
                "label": "K ♠",
                "color": "ink",
                "subtitle": "",
                "value": "K",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "AD:0",
                "label": "A ♦",
                "color": "red",
                "subtitle": "",
                "value": "A",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "JS:0",
                "label": "J ♠",
                "color": "ink",
                "subtitle": "",
                "value": "J",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "9C:0",
                "label": "9 ♣",
                "color": "ink",
                "subtitle": "",
                "value": "9",
                "suit": "♣",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 9,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [
              {
                "id": "TH:0",
                "label": "10 ♥",
                "color": "red",
                "subtitle": "",
                "value": "10",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QS:0",
                "label": "Q ♠",
                "color": "ink",
                "subtitle": "",
                "value": "Q",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              },
              {
                "id": "QD:0",
                "label": "Q ♦",
                "color": "red",
                "subtitle": "",
                "value": "Q",
                "suit": "♦",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "3H:0",
            "label": "3 ♥",
            "color": "red",
            "subtitle": "",
            "value": "3",
            "suit": "♥",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": {
          "id": "3H:0",
          "label": "3 ♥",
          "color": "red",
          "subtitle": "",
          "value": "3",
          "suit": "♥",
          "colors": [],
          "effect": "",
          "set_name": null,
          "set_size": null,
          "rent_ladder": []
        },
        "drawn": null,
        "draw_count": 6,
        "pot": 0,
        "message": "Match or beat 3 (or play a 2 or 10) from your hand, or take the pile.",
        "actions": [],
        "winners": [],
        "detail": {
          "stages": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": "hand",
            "a90ad487-497e-590b-9a11-fe09c15b89b2": "hand",
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": "hand",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": "hand",
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": "hand"
          },
          "hand_counts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 3,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 3,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 3,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 3,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 3
          },
          "hidden_slots": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": [
              true,
              true,
              true
            ],
            "a90ad487-497e-590b-9a11-fe09c15b89b2": [
              true,
              true,
              true
            ],
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": [
              true,
              true,
              true
            ],
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": [
              true,
              true,
              true
            ],
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": [
              true,
              true,
              true
            ]
          },
          "pile_count": 1,
          "burned_count": 0,
          "comparison_rank": "3",
          "low_required": false,
          "settings": {
            "seven_low": false,
            "transparent_three": false
          },
          "finish_order": [],
          "loser": null,
          "last_play": {
            "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "type": "play",
            "count": 1,
            "burned": 0,
            "cards": [
              {
                "id": "3H:0",
                "label": "3 ♥",
                "color": "red",
                "subtitle": "",
                "value": "3",
                "suit": "♥",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            ]
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Secret Santa · minimum seats",
    "screen": {
      "id": "8c081df3-0a41-5c3e-8879-79d1cee95c6c",
      "name": "Living room",
      "code": "482913",
      "game_id": "secret-santa",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "3bc22994-9d15-52d3-ab7d-f70c36b102f9",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "secret-santa",
        "phase": "setup",
        "current_player": null,
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Secret Santa · maximum seats",
    "screen": {
      "id": "b41ee515-9ffd-502e-b8b2-fce3a1b6957c",
      "name": "Living room",
      "code": "482913",
      "game_id": "secret-santa",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 1,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "3bc22994-9d15-52d3-ab7d-f70c36b102f9",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "secret-santa",
        "phase": "setup",
        "current_player": null,
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {}
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Housie · minimum seats",
    "screen": {
      "id": "5eb31823-9dd0-5896-b9a7-c563b38771f1",
      "name": "Living room",
      "code": "482913",
      "game_id": "housie",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "a7dcf0a0-308b-5644-9728-bf40c495a1a3",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "housie",
        "phase": "calling",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 84,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {
          "ticket": [],
          "marked": [],
          "called": [
            79,
            71,
            7,
            37,
            14,
            4
          ],
          "last_called": 4,
          "auto_mark": true,
          "prizes": [
            {
              "key": "early_five",
              "label": "Early five",
              "points": 1,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "top_line",
              "label": "Top line",
              "points": 2,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "middle_line",
              "label": "Middle line",
              "points": 2,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "bottom_line",
              "label": "Bottom line",
              "points": 2,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "full_house",
              "label": "Full house",
              "points": 5,
              "winners": [],
              "won_on_call": null
            }
          ],
          "claimable": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Housie · maximum seats",
    "screen": {
      "id": "79771382-af5d-5b75-9a32-cb23e9d786bd",
      "name": "Living room",
      "code": "482913",
      "game_id": "housie",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 20,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "a7dcf0a0-308b-5644-9728-bf40c495a1a3",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "aa5dff8e-7c3b-5671-b480-7742348cb340",
          "name": "Femi",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "d05a0b12-dbdd-5d8c-ac15-32d14a3945d6",
          "name": "Ines",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:cc09a63c791a51c39bf3983bc713e8ea",
          "name": "Ravi",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "47465aa5-49a0-5dc8-b205-381e50d338d7",
          "name": "Zoe",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "housie",
        "phase": "calling",
        "current_player": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 3,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 3,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "aa5dff8e-7c3b-5671-b480-7742348cb340",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "d05a0b12-dbdd-5d8c-ac15-32d14a3945d6",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:cc09a63c791a51c39bf3983bc713e8ea",
            "count": 1,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "47465aa5-49a0-5dc8-b205-381e50d338d7",
            "count": 2,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 84,
        "pot": 0,
        "message": "",
        "actions": [],
        "winners": [],
        "detail": {
          "ticket": [],
          "marked": [],
          "called": [
            22,
            61,
            32,
            59,
            8,
            10
          ],
          "last_called": 10,
          "auto_mark": true,
          "prizes": [
            {
              "key": "early_five",
              "label": "Early five",
              "points": 1,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "top_line",
              "label": "Top line",
              "points": 2,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "middle_line",
              "label": "Middle line",
              "points": 2,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "bottom_line",
              "label": "Bottom line",
              "points": 2,
              "winners": [],
              "won_on_call": null
            },
            {
              "key": "full_house",
              "label": "Full house",
              "points": 5,
              "winners": [],
              "won_on_call": null
            }
          ],
          "claimable": []
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Liar’s Dice · minimum seats",
    "screen": {
      "id": "c6132838-c97b-5b61-af16-0d98b19c18b3",
      "name": "Living room",
      "code": "482913",
      "game_id": "liars-dice",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "2f029c8a-e9ed-5b72-b86f-19d83717f51d",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "liars-dice",
        "phase": "bidding",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 5,
            "score": 5,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 4,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Open the bidding: choose a face and how many of it are on the table.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 2,
          "dice": [],
          "total_dice": 9,
          "wild_ones": true,
          "bid": null,
          "bids": [],
          "starter": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "out": [],
          "reveal": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Liar’s Dice · maximum seats",
    "screen": {
      "id": "3c36e435-e84d-5e18-bcb8-31214392bb87",
      "name": "Living room",
      "code": "482913",
      "game_id": "liars-dice",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "2f029c8a-e9ed-5b72-b86f-19d83717f51d",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "liars-dice",
        "phase": "bidding",
        "current_player": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 5,
            "score": 5,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 5,
            "score": 5,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 5,
            "score": 5,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 5,
            "score": 5,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 4,
            "score": 4,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 5,
            "score": 5,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Open the bidding: choose a face and how many of it are on the table.",
        "actions": [],
        "winners": [],
        "detail": {
          "round": 2,
          "dice": [],
          "total_dice": 29,
          "wild_ones": true,
          "bid": null,
          "bids": [],
          "starter": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "out": [],
          "reveal": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Bluff · minimum seats",
    "screen": {
      "id": "28f03583-9eef-5028-96d4-d2dcdd98bf8c",
      "name": "Living room",
      "code": "482913",
      "game_id": "bluff",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "b2e1f35b-d2cd-5ee1-8faa-28de0bff7276",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "bluff",
        "phase": "playing",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 25,
            "score": 25,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 24,
            "score": 24,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Start a round: play one to four cards face down and say what rank they are.",
        "actions": [],
        "winners": [],
        "detail": {
          "rank": null,
          "pile_count": 0,
          "discarded_count": 3,
          "plays": [],
          "last_play": null,
          "passed": [],
          "going_out": null,
          "reveal": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Bluff · maximum seats",
    "screen": {
      "id": "942af493-d817-5b4a-9a37-d3219e0038e5",
      "name": "Living room",
      "code": "482913",
      "game_id": "bluff",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 6,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "b2e1f35b-d2cd-5ee1-8faa-28de0bff7276",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "bluff",
        "phase": "playing",
        "current_player": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 6,
            "score": 6,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 9,
            "score": 9,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 8,
            "score": 8,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 13,
            "score": 13,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 8,
            "score": 8,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 8,
            "score": 8,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Start a round: play one to four cards face down and say what rank they are.",
        "actions": [],
        "winners": [],
        "detail": {
          "rank": null,
          "pile_count": 0,
          "discarded_count": 0,
          "plays": [],
          "last_play": null,
          "passed": [],
          "going_out": null,
          "reveal": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Truth or Dare · minimum seats",
    "screen": {
      "id": "db677457-56b9-5b3f-b710-780caa3dab13",
      "name": "Living room",
      "code": "482913",
      "game_id": "truth-or-dare",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "073d6665-92d4-549f-8279-7be359102b80",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "truth-or-dare",
        "phase": "result",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Everyone can see the choices. Move on when you are ready.",
        "actions": [],
        "winners": [],
        "detail": {
          "edition": "friendly",
          "fates": [
            "Kiss",
            "Marry",
            "Leave behind"
          ],
          "burning_building": true,
          "turns_per_player": 4,
          "turns_taken": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1
          },
          "prompt": null,
          "swaps_left": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0
          },
          "last_result": {
            "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "kind": "burning",
            "text": null,
            "candidates": [
              {
                "label": "a sword swallower",
                "player": null
              },
              {
                "label": "a tightrope walker",
                "player": null
              },
              {
                "label": "a human cannonball",
                "player": null
              }
            ],
            "fates": [
              2,
              1,
              0
            ],
            "outcome": "assigned",
            "points": 1
          },
          "scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Truth or Dare · maximum seats",
    "screen": {
      "id": "02ce91d4-bee0-535f-9088-d8f5cebae0e3",
      "name": "Living room",
      "code": "482913",
      "game_id": "truth-or-dare",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 16,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "073d6665-92d4-549f-8279-7be359102b80",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "truth-or-dare",
        "phase": "result",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 1,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Everyone can see the choices. Move on when you are ready.",
        "actions": [],
        "winners": [],
        "detail": {
          "edition": "friendly",
          "fates": [
            "Kiss",
            "Marry",
            "Leave behind"
          ],
          "burning_building": true,
          "turns_per_player": 2,
          "turns_taken": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 0,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 0,
            "bot:5afdb92ca98e5b409a74a365b454b95b": 0,
            "061b4a25-3f84-5d66-a8b6-bde954010cdc": 0,
            "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2": 0,
            "bot:f6ca53d689a05d04aacc47fe1d025b43": 0
          },
          "prompt": null,
          "swaps_left": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 1,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 1,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 1,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 1,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 1,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 1,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 1,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 1,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 1,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 1,
            "bot:5afdb92ca98e5b409a74a365b454b95b": 1,
            "061b4a25-3f84-5d66-a8b6-bde954010cdc": 1,
            "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2": 1,
            "bot:f6ca53d689a05d04aacc47fe1d025b43": 1
          },
          "last_result": {
            "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "kind": "burning",
            "text": null,
            "candidates": [
              {
                "label": "a sword swallower",
                "player": null
              },
              {
                "label": "a tightrope walker",
                "player": null
              },
              {
                "label": "a human cannonball",
                "player": null
              }
            ],
            "fates": [
              2,
              1,
              0
            ],
            "outcome": "assigned",
            "points": 1
          },
          "scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 0,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 0,
            "bot:5afdb92ca98e5b409a74a365b454b95b": 0,
            "061b4a25-3f84-5d66-a8b6-bde954010cdc": 0,
            "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2": 0,
            "bot:f6ca53d689a05d04aacc47fe1d025b43": 0
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Quiz night · minimum seats",
    "screen": {
      "id": "b3de29d4-9cba-5174-af52-42b538aeb81f",
      "name": "Living room",
      "code": "482913",
      "game_id": "quiz-night",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 2,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "78e70ccd-01ea-5405-8200-caa3d33923ca",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "quiz-night",
        "phase": "question",
        "current_player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 150,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 100,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 7,
        "pot": 0,
        "message": "Everyone is answering.",
        "actions": [],
        "winners": [],
        "detail": {
          "question": {
            "number": 3,
            "total": 10,
            "id": "in-10",
            "category": "india",
            "category_label": "India",
            "text": "Who founded the Mughal Empire in India?",
            "options": [
              "Sher Shah Suri",
              "Akbar",
              "Humayun",
              "Babur"
            ],
            "double": false
          },
          "answered": [],
          "my_answer": null,
          "reveal": null,
          "scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 150,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 100
          },
          "correct_counts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1
          },
          "categories": [
            "general_knowledge",
            "india",
            "movies_tv",
            "music",
            "sports",
            "science_nature",
            "geography",
            "food_drink"
          ],
          "scoring": {
            "answer_points": 100,
            "first_bonus": 50,
            "final_multiplier": 2
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Quiz night · maximum seats",
    "screen": {
      "id": "a51fee59-c5a7-52e8-bc86-2f4c46cf7e0e",
      "name": "Living room",
      "code": "482913",
      "game_id": "quiz-night",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 20,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "78e70ccd-01ea-5405-8200-caa3d33923ca",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
          "name": "Lena",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
          "name": "Omar",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
          "name": "Yuki",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
          "name": "Bea",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "aa5dff8e-7c3b-5671-b480-7742348cb340",
          "name": "Femi",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "d05a0b12-dbdd-5d8c-ac15-32d14a3945d6",
          "name": "Ines",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:cc09a63c791a51c39bf3983bc713e8ea",
          "name": "Ravi",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "47465aa5-49a0-5dc8-b205-381e50d338d7",
          "name": "Zoe",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "quiz-night",
        "phase": "question",
        "current_player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 1,
            "score": 150,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 1,
            "score": 100,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:5afdb92ca98e5b409a74a365b454b95b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "061b4a25-3f84-5d66-a8b6-bde954010cdc",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:f6ca53d689a05d04aacc47fe1d025b43",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "aa5dff8e-7c3b-5671-b480-7742348cb340",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "d05a0b12-dbdd-5d8c-ac15-32d14a3945d6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:cc09a63c791a51c39bf3983bc713e8ea",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "47465aa5-49a0-5dc8-b205-381e50d338d7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 8,
        "pot": 0,
        "message": "Everyone is answering.",
        "actions": [],
        "winners": [],
        "detail": {
          "question": {
            "number": 2,
            "total": 10,
            "id": "sn-34",
            "category": "science_nature",
            "category_label": "Science & nature",
            "text": "What mainly causes the tides in Earth's oceans?",
            "options": [
              "The Moon's gravity",
              "Wind",
              "Ocean currents",
              "Earth's magnetic field"
            ],
            "double": false
          },
          "answered": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2"
          ],
          "my_answer": null,
          "reveal": null,
          "scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 150,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 100,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 0,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 0,
            "bot:5afdb92ca98e5b409a74a365b454b95b": 0,
            "061b4a25-3f84-5d66-a8b6-bde954010cdc": 0,
            "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2": 0,
            "bot:f6ca53d689a05d04aacc47fe1d025b43": 0,
            "aa5dff8e-7c3b-5671-b480-7742348cb340": 0,
            "d05a0b12-dbdd-5d8c-ac15-32d14a3945d6": 0,
            "bot:cc09a63c791a51c39bf3983bc713e8ea": 0,
            "47465aa5-49a0-5dc8-b205-381e50d338d7": 0
          },
          "correct_counts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 1,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 1,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 0,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 0,
            "bot:5afdb92ca98e5b409a74a365b454b95b": 0,
            "061b4a25-3f84-5d66-a8b6-bde954010cdc": 0,
            "35c775ae-ff45-5ab5-a0b8-4b1ee8146ad2": 0,
            "bot:f6ca53d689a05d04aacc47fe1d025b43": 0,
            "aa5dff8e-7c3b-5671-b480-7742348cb340": 0,
            "d05a0b12-dbdd-5d8c-ac15-32d14a3945d6": 0,
            "bot:cc09a63c791a51c39bf3983bc713e8ea": 0,
            "47465aa5-49a0-5dc8-b205-381e50d338d7": 0
          },
          "categories": [
            "general_knowledge",
            "india",
            "movies_tv",
            "music",
            "sports",
            "science_nature",
            "geography",
            "food_drink"
          ],
          "scoring": {
            "answer_points": 100,
            "first_bonus": 50,
            "final_multiplier": 2
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "29 · minimum seats",
    "screen": {
      "id": "a40ddc98-38b8-5c77-9202-e976f8418270",
      "name": "Living room",
      "code": "482913",
      "game_id": "twenty-nine",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 4,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "ca20cdab-83f1-5b58-8ed1-0628927ea1bd",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "twenty-nine",
        "phase": "playing",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 8,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 8,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "8S:0",
            "label": "8 ♠",
            "color": "ink",
            "subtitle": "",
            "value": "8",
            "suit": "♠",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Spades were led. Follow suit if you can.",
        "actions": [],
        "winners": [],
        "detail": {
          "deal": 1,
          "dealer": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "teams": [
            [
              "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b"
            ],
            [
              "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "bot:45763f3ec9f45dad8e519fb4882f3c6a"
            ]
          ],
          "game_points": [
            0,
            0
          ],
          "match_target": 6,
          "settings": {
            "short_match": false
          },
          "bids": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "amount": null
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "amount": null
            },
            {
              "player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
              "amount": 16
            },
            {
              "player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
              "amount": null
            }
          ],
          "high_bid": {
            "player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "amount": 16
          },
          "passed": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a"
          ],
          "bidder": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "bid": 16,
          "target": 16,
          "trump_set_aside": true,
          "trump_revealed": false,
          "trump_suit": null,
          "trump_card": null,
          "concealed_trump": null,
          "revealed_by": null,
          "revealed_in_trick": null,
          "must_trump": null,
          "leader": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "trick": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "card": {
                "id": "8S:0",
                "label": "8 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            }
          ],
          "tricks": [],
          "last_trick": null,
          "points": [
            0,
            0
          ],
          "pair": null,
          "last_deal": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "29 · maximum seats",
    "screen": {
      "id": "7b272a14-146e-5053-83ff-7d53a94bcba4",
      "name": "Living room",
      "code": "482913",
      "game_id": "twenty-nine",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 4,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "ca20cdab-83f1-5b58-8ed1-0628927ea1bd",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "twenty-nine",
        "phase": "playing",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 8,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 7,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 8,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [
          {
            "id": "8S:0",
            "label": "8 ♠",
            "color": "ink",
            "subtitle": "",
            "value": "8",
            "suit": "♠",
            "colors": [],
            "effect": "",
            "set_name": null,
            "set_size": null,
            "rent_ladder": []
          }
        ],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Spades were led. Follow suit if you can.",
        "actions": [],
        "winners": [],
        "detail": {
          "deal": 1,
          "dealer": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "teams": [
            [
              "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b"
            ],
            [
              "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "bot:45763f3ec9f45dad8e519fb4882f3c6a"
            ]
          ],
          "game_points": [
            0,
            0
          ],
          "match_target": 6,
          "settings": {
            "short_match": false
          },
          "bids": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "amount": null
            },
            {
              "player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
              "amount": null
            },
            {
              "player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
              "amount": 16
            },
            {
              "player": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
              "amount": null
            }
          ],
          "high_bid": {
            "player": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "amount": 16
          },
          "passed": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "bot:45763f3ec9f45dad8e519fb4882f3c6a"
          ],
          "bidder": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "bid": 16,
          "target": 16,
          "trump_set_aside": true,
          "trump_revealed": false,
          "trump_suit": null,
          "trump_card": null,
          "concealed_trump": null,
          "revealed_by": null,
          "revealed_in_trick": null,
          "must_trump": null,
          "leader": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "trick": [
            {
              "player": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
              "card": {
                "id": "8S:0",
                "label": "8 ♠",
                "color": "ink",
                "subtitle": "",
                "value": "8",
                "suit": "♠",
                "colors": [],
                "effect": "",
                "set_name": null,
                "set_size": null,
                "rent_ladder": []
              }
            }
          ],
          "tricks": [],
          "last_trick": null,
          "points": [
            0,
            0
          ],
          "pair": null,
          "last_deal": null
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Two truths and a lie · minimum seats",
    "screen": {
      "id": "ce9630d3-6aa5-510c-b81a-d53625507447",
      "name": "Living room",
      "code": "482913",
      "game_id": "two-truths",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 3,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "1199d772-9bdf-5cd0-960f-bb861bb1450e",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "two-truths",
        "phase": "writing",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Everyone is writing two truths and a lie.",
        "actions": [],
        "winners": [],
        "detail": {
          "ready": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958"
          ],
          "own": null,
          "round": null,
          "voted": [],
          "my_vote": null,
          "my_lie": null,
          "reveal": null,
          "reveals": [],
          "scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0
          },
          "correct_counts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0
          },
          "limits": {
            "statements": 3,
            "min_length": 3,
            "max_length": 100
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  },
  {
    "label": "Two truths and a lie · maximum seats",
    "screen": {
      "id": "1c485734-3fda-5a0d-b889-7d67e13937ab",
      "name": "Living room",
      "code": "482913",
      "game_id": "two-truths",
      "owner_id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
      "capacity": 12,
      "settings": {},
      "status": "playing",
      "revision": 1,
      "match_id": "1199d772-9bdf-5cd0-960f-bb861bb1450e",
      "match_version": 7,
      "members": [
        {
          "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
          "name": "Alexandra with a rather long name",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
          "name": "Dev",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
          "name": "Mira",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
          "name": "Sam",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
          "name": "Noor",
          "avatar": 4,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
          "name": "Alex",
          "avatar": 5,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
          "name": "Jules",
          "avatar": 6,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
          "name": "Kai",
          "avatar": 7,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
          "name": "Robin",
          "avatar": 0,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
          "name": "Ari",
          "avatar": 1,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": true,
          "bot_level": null
        },
        {
          "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
          "name": "Priya",
          "avatar": 2,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        },
        {
          "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
          "name": "Tomás",
          "avatar": 3,
          "frame": null,
          "photo": null,
          "ready": true,
          "seated": true,
          "connected": true,
          "last_seen": 0.0,
          "is_bot": false,
          "bot_level": null
        }
      ],
      "game": {
        "game_id": "two-truths",
        "phase": "writing",
        "current_player": "a90ad487-497e-590b-9a11-fe09c15b89b2",
        "players": [
          {
            "id": "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a90ad487-497e-590b-9a11-fe09c15b89b2",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:45763f3ec9f45dad8e519fb4882f3c6a",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10018c53-4bf9-5816-89a8-22fa2bfc578c",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "1413b379-1a46-524c-9bde-13bac0c8a3f6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:6fcbd3d7bc8a598a81614f14d590e6ef",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "bot:1db25f2e864b5b708c321a20b7dadce6",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "a39ce0c5-1316-51c5-a242-75543bcb186e",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          },
          {
            "id": "10047659-12d4-596b-ac5f-29c0b0cbf0a7",
            "count": 0,
            "score": 0,
            "chips": null,
            "bet": 0,
            "folded": false,
            "eliminated": false,
            "removed_slots": [],
            "cards": [],
            "bank": [],
            "properties": {}
          }
        ],
        "hand": [],
        "community": [],
        "discard": null,
        "drawn": null,
        "draw_count": 0,
        "pot": 0,
        "message": "Everyone is writing two truths and a lie.",
        "actions": [],
        "winners": [],
        "detail": {
          "ready": [
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958"
          ],
          "own": null,
          "round": null,
          "voted": [],
          "my_vote": null,
          "my_lie": null,
          "reveal": null,
          "reveals": [],
          "scores": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 0,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 0
          },
          "correct_counts": {
            "31cd66a2-c0c9-5aa4-8f92-5f60a23c5958": 0,
            "a90ad487-497e-590b-9a11-fe09c15b89b2": 0,
            "f82a6564-6d46-5e2d-9e0b-8a0072f37a7b": 0,
            "bot:45763f3ec9f45dad8e519fb4882f3c6a": 0,
            "10018c53-4bf9-5816-89a8-22fa2bfc578c": 0,
            "1413b379-1a46-524c-9bde-13bac0c8a3f6": 0,
            "bot:6fcbd3d7bc8a598a81614f14d590e6ef": 0,
            "4f28b3b1-96f0-54b6-8b2a-b639bf3f1de8": 0,
            "8c0526ab-e92b-5676-bbc2-1ab37ea2aba6": 0,
            "bot:1db25f2e864b5b708c321a20b7dadce6": 0,
            "a39ce0c5-1316-51c5-a242-75543bcb186e": 0,
            "10047659-12d4-596b-ac5f-29c0b0cbf0a7": 0
          },
          "limits": {
            "statements": 3,
            "min_length": 3,
            "max_length": 100
          }
        }
      },
      "paused": false,
      "missing_players": [],
      "last_action": null,
      "activity": []
    }
  }
] satisfies { label: string; screen: components["schemas"]["ScreenView"] }[];
