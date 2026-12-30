-- Only after putting back a deployment from before 30 December 2026 (commit 9dc43de or older).
-- That code cannot read rooms in the Beach house, Night fair or Snow lodge, or the new form of a
-- talking circle. The new columns and tables stay: the older code ignores them.
-- Rehearsed on a copy of the schema. Run it on production only with the owner's yes.
BEGIN;
SET LOCAL lock_timeout = '5s';
-- Where guests stand at a party. It is written again within seconds.
DELETE FROM games.party_presence;
-- Parties in a space the older code does not know move to the Salon.
UPDATE games.rooms SET party_zone = 'salon', party_doors = '[]', revision = revision + 1
WHERE party_zone IN ('beach', 'fair', 'lodge');
COMMIT;
