# Destination painting notes

These are original menu illustrations made for this game. The seven 2 × 2 sheets below are listed in row-major order. The selected dark studies replace earlier bright explorations. The game stores only the 28 final crops. Name and location labels are set by the menu so they scale independently. Landmarks in the game use stylised geometry and their own collision footprints. All layouts are fictional.

## Shared direction

Create a sombre survival action GAME level selection art atlas. Widescreen 16:9 illustration, EXACTLY TWO equal columns and TWO equal rows, FOUR separate mini landscapes perfectly tessellated in an even 2x2 grid, NO borders, no white gutters or dividers, NO text, no fonts or logo. Each fills its quadrant right to the edge. All four MUST be dark, highly atmospheric, restrained colours, moody and ominous, mature horror, shadowy, desaturated and gloomy. Each an apocalyptic city empty of people except 3 or 4 tiny silhouettes of ominous shambling infected in the shadows. Dramatic, readable, iconic and full of depth. Distant glimmers of light through fog, strong silhouettes of landmark shapes. NO bright skies, no garish colours, no travel posters. No typography or words. These are detailed premium illustrated backgrounds for a zombie video game, fill the frame.

## Sheet 1

richly textured oil paint concept art, bold soot stains, tense atmosphere

1. Hyderabad abandoned Indian wedding, a desolate amber mandap draped with wilted strings of marigolds in a courtyard near four Charminar towers, foggy and deep dark wine-red velvet, wedding lamps in the rain
2. Dubai Mall, a giant cyan shark silhouette in a darkened cracked aquarium and brutalist drowned mall interior
3. Bali black volcanic coast, storm clouds, traditional split stone temple gate under a dark celadon sky with grey surf
4. Thailand Full Moon beach party, silver moon behind violet storm clouds, abandoned speaker stacks, torn bunting, palm silhouettes

## Sheet 2

graphic noir, screenprint ink gouache, dramatic hard-edged shadows, halftone

1. Tokyo anime street, moody rain at midnight in narrow streets with backlit original anime girl billboard, controlled muted wine red glow against blue-black shadows
2. Eiffel Tower rises through smoky charcoal Paris, tiny orange fires and soft fog
3. Colosseum in Rome emerging from ember dust with silhouettes of pines, muted oxblood
4. London Big Ben at night amidst cold grey fog, derelict red double decker bus, wet reflections

## Sheet 3

cinematic analog film still, grainy liminal rain-slick neo noir

1. Venice Grand Canal with sinking gondolas in a haunted fog, ancient palaces and a desaturated emerald lagoon
2. Mumbai monsoon rail bazaar, an abandoned yellow rickshaw and a looming red and cream train in shadow, one headlight and pouring rain
3. Seoul K-pop concert arena, broken heart-shape stage, purple laser beams through smoky shadows
4. Miami art deco Ocean Drive, drowned sports car, dark palms, flickering muted turquoise hotel sign

## Sheet 4

graphic novel, dark silkscreen duo tone with striking gestural inky outlines, woodcut print textures

1. Pyramids of Cairo under a black eclipse, amber sand engulfing desert bazaar
2. Rio after a deserted carnival, feathered floats and Sugarloaf Mt silhouette under a muted green sky with cold mist
3. Manhattan Times Square in rain after curfew, dark skyscraper canyons, dying signs and abandoned yellow cab
4. Santorini blue dome and ghostly pale cliff houses descending towards stormy sea, ink blue sky

## Sheet 5

hand painted dark gothic survival fantasy, luminous local pools of light, ancient stone textures

1. Jaipur ruined palace, scalloped arches and a ghostly peacock in the rain, dark garnet sandstone
2. Reykjavik harbour during snowstorm, glass concert hall, distant dark mint wisps of aurora borealis
3. Sydney Opera House at midnight under subdued searchlights with dark bridge silhouette
4. Oaxaca Day of the Dead altar, sugar skull in a courtyard of old houses under midnight sky, flickering candles in rich dark ochre shadows

## Sheet 6

Source sheet `exec-513ee3e4-89c3-4813-9e28-635f4d8eb08e.png` supplies slots 21–24.

1. Night Bazaar, Hyderabad. Frame Charminar with bangle stalls and warm lamps against deep plum shadows.
2. Floating Market, Bangkok. Let the canopy and produce boats stand out against dark green water.
3. Neon Strip, Las Vegas. Keep the casino lights in small pink pools against a muted violet floor.
4. Ice Station, Antarctica. Hold the satellite dish silhouette against a cold blue horizon above the polar labs.

## Sheet 7

Source sheet `exec-5a0f0627-ac33-479d-a1ae-7686b330436c.png` supplies slots 25–28.

1. Film City, Mumbai. Use studio lamps and the outlines of vintage cars to lead into the soundstage.
2. Sky Gardens, Singapore. Pick out the Supertree canopy and glass planters through jade mist.
3. Techno Bunker, Berlin. Place the DJ booth between dark speaker walls with restrained red accents.
4. Lantern Trail, Kyoto. Set the vermilion torii and small stone lanterns against a blue-black path.

For both sheets, split at the horizontal and vertical midpoints. Trim nine pixels from each edge of each quadrant. Resize each crop to 768 × 432 and encode it as WebP at quality 84. Pack the four images in reading order, top left through bottom right.

## Substituting a painting

Keep the map ID and array order stable. Use a landscape frame around 16 by 9 with a recognisable silhouette in the centre or right third, test the crop at phone width, and retain the darker left gradient for the level name. Convert the chosen crop to an embedded WebP URL in the corresponding slot in `atlas.json`. Run the standalone build and check that each thumbnail, main image and setting sample shows the correct destination.
