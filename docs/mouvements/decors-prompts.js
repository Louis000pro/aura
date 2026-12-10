V.DC="Create a background scene for a fitness app, rendered in a soft 3D cartoon style: smooth stylized shapes, matte materials, gentle global illumination, simple and calm, like a high-end animated short. Landscape format 3:2. Camera: eye level at about the hip height of an adult, looking perfectly straight and level, no tilt, no wide-angle distortion. The floor is flat and level and fills the lower part of the image. Leave a large EMPTY open area in the center of the image, on the floor, where one person will exercise later: no object, no furniture, no plant, no people in that central area. The ground in that empty spot is at about 85% of the image height from the top, and an adult standing there would be about 60% of the image height tall. The background beyond is slightly softer, for depth. No people, no animals, no text, no logos, no brand. Color world shared by all the scenes of this app: soft lavender and violet tones with warm peach and golden light, calm and premium, never neon. Scene: ";
V.DS={
toits:"a rooftop terrace at dawn above a calm city, wooden deck floor, a few potted plants and a railing at the far edges, the sky glowing lavender and peach with the sun just rising.",
salle:"a bright modern gym, light wooden floor, dumbbell racks and a few machines against the back wall, big windows letting in warm morning light.",
salon:"a cozy apartment living room in the morning, light wooden floor with a large soft rug in the middle, a sofa and plants at the sides, a window with sheer curtains.",
parc:"a city park in the morning, a wide flat lawn in the foreground, a path, trees and a wooden bench in the distance, soft sunlight through the leaves.",
plage:"a quiet sandy beach at golden hour, flat smooth sand in the foreground, calm sea and gentle waves behind, a warm lavender and peach sky.",
foret:"a misty forest clearing in the early morning, flat mossy ground in the foreground, tall trees around, soft sunbeams through the mist.",
lac:"an alpine lakeside meadow at dawn, flat grass in the foreground, a calm mirror lake and soft mountains behind, lavender sky.",
studio:"a calm yoga studio, light wooden floor, a large window with plants, a few rolled mats and cushions against the side walls, soft daylight.",
garage:"a tidy home garage gym, smooth concrete floor, a few kettlebells, a bench and shelves against the walls, warm hanging lights, the garage door half open on a sunny street.",
nuages:"a stone terrace floating above a sea of soft clouds at sunrise, flat pale stone floor, a few small plants and low columns at the edges, a glowing lavender and gold sky."
};
V.vide=async()=>{for(let i=0;i<20&&!document.querySelector('.ProseMirror');i++)await new Promise(r=>setTimeout(r,500));const ed=document.querySelector('#prompt-textarea')||document.querySelector('.ProseMirror');ed.focus();document.execCommand('selectAll');document.execCommand('delete');await new Promise(r=>setTimeout(r,400));return ed.innerText.trim().length;};
V.dc=async(k)=>{await V.vide();return V.go(V.DC+V.DS[k],[]);};
V.dok=(k)=>V.garder('D_'+k+'.webp');
// Deuxième série de décors (2026-12-09). Même consigne commune V.DC que decors.js.
// base : toujours disponibles (le lieu et l'heure de la séance) ; recompense : à gagner, plus rares.
V.DS2={
// --- Base : compléter les lieux et les heures ---
chambre:"a bright bedroom in the morning, light wooden floor with a soft round rug in the middle, a made bed and a small plant at the far sides, a window with sheer curtains and soft sunlight.",
salonsoir:"a cozy apartment living room in the evening, light wooden floor with a large soft rug in the middle, a sofa and plants at the sides, warm floor lamps glowing, the window showing a lavender dusk sky.",
sallesoir:"a modern gym at night, light wooden floor, dumbbell racks and a few machines against the back wall, warm hanging lamps, big windows showing city lights in a deep violet night.",
balcon:"a large apartment balcony at sunset, light wooden deck floor, a few potted plants and a glass railing at the far edges, the city skyline below under a peach and lavender sunset sky.",
piste:"an empty outdoor running track and sports field in the morning, the flat lavender-tinted track and green field in the foreground, low stands and trees in the distance, soft golden sunlight.",
quai:"a calm riverside promenade in the morning, flat pale stone paving in the foreground, a low railing, the river and a softly lit old city on the far bank, gentle morning haze.",
hotel:"a calm modern hotel room, soft carpet floor with a clear open space in the middle, a neatly made bed and an armchair at the far sides, a large window with a view of a sunny city.",
loft:"an industrial loft gym, smooth concrete floor, brick walls with tall arched windows, a few kettlebells and a rope against the walls, warm afternoon light pouring in.",
// --- Récompenses : plus rares, plus rêveuses, même rendu ---
lavande:"a lavender field in Provence at sunset, a flat dirt path area in the foreground, endless rows of purple lavender on each side, a warm golden sun low on the horizon.",
cerisiers:"a Japanese zen garden in spring, a flat wooden deck in the foreground, cherry blossom trees in full bloom at the sides with falling pink petals, a calm pond and a small red bridge in the distance.",
desert:"smooth sand dunes in the desert at sunset, flat compact sand in the foreground, tall soft dunes behind, a huge peach and gold sun low in a lavender sky.",
sommet:"a flat rocky summit high in the mountains at sunrise, flat pale rock in the foreground, a sea of clouds below and snowy peaks glowing pink and gold in the distance.",
lagon:"a wooden pier over a turquoise lagoon in the tropics, flat wooden planks in the foreground, crystal clear water, a small island with palm trees in the distance, golden late afternoon light.",
serre:"a large glass greenhouse full of lush tropical plants, a flat tiled floor in the foreground, tall green plants and hanging vines at the sides, warm sunlight through the glass roof.",
cascade:"a tropical waterfall pool, a flat smooth stone platform in the foreground, a tall waterfall falling into a calm pool behind, lush jungle around, soft mist and sunbeams.",
aurore:"a snowy plain at night under the northern lights, flat smooth snow in the foreground, a few snowy pine trees in the distance, green and violet aurora waving across a starry sky.",
etoiles:"a rooftop observatory terrace at night, flat stone floor in the foreground, a small dome and a telescope at the far side, a deep violet sky full of stars and the Milky Way.",
lune:"the surface of the moon, flat pale grey lunar ground in the foreground with a few small craters at the sides, the Earth rising big and glowing in a black and deep violet starry sky."
};
V.dc2=async(k)=>{await V.vide();return V.go(V.DC+V.DS2[k],[]);};
V.dok2=(k)=>V.garder('D2_'+k+'.webp');
// Décors en hauteur pour le téléphone (essai du 2026-12-09) : format 2:3, les éléments qui disent le lieu
// dans la bande du milieu, le haut simple (boutons), sol à 85 %, une personne debout à 55 %.
// Les scènes nomment ce qui doit se voir derrière et de chaque côté du personnage.
V.DCV="Create a background scene for a fitness app, rendered in a soft 3D cartoon style: smooth stylized shapes, matte materials, gentle global illumination, simple and calm, like a high-end animated short. PORTRAIT format 2:3, vertical, taller than wide: it fills a phone screen. Camera: eye level at about the hip height of an adult, looking perfectly straight and level, no tilt, no wide-angle distortion. The floor is flat and level and fills the lower part of the image. Leave an EMPTY open area on the floor in the center, where one person will exercise later: an adult standing there, and the same person lying down doing push-ups across almost the whole width of the image, must both fit. No object, no furniture, no plant, no people in that central floor area. The ground in that empty spot is at about 85% of the image height from the top, and an adult standing there would be about 55% of the image height tall. IMPORTANT: the frame is narrow, so the elements that tell what this place is must be clearly visible INSIDE the frame: place them close behind the empty spot and on both sides, in the middle band of the image, between 20% and 80% of the height. Keep the top 15% of the image simple (wall, ceiling or sky) because buttons will sit there. The background beyond is slightly softer, for depth. No people, no animals, no text, no logos, no brand. Color world shared by all the scenes of this app: soft lavender and violet tones with warm peach and golden light, calm and premium, never neon. Scene: ";
V.DSV={
salon:"a cozy apartment living room in the morning, light wooden floor with a large soft rug in the middle; right behind the empty spot a low sofa with cushions and a throw, on the left a tall green plant and a floor lamp, on the right a low wooden TV cabinet with a few books and a small framed picture on the wall, a window with sheer curtains above the sofa.",
salle:"a bright modern gym, light wooden floor; on the left a dumbbell rack with round dumbbells, on the right a treadmill and a cable machine, behind the empty spot a wall mirror and a tall window with warm morning light, a few kettlebells on the floor at the far sides.",
parc:"a city park in the morning, a flat green lawn in the foreground; behind the empty spot a curved gravel path and a wooden park bench under a big leafy tree on the left, a lamppost and flower bushes on the right, more trees and soft sunlight through the leaves.",
lune:"the surface of the moon, flat pale grey lunar ground in the foreground with a few small craters at the far sides; the Earth rising big and glowing just behind and above the empty spot, filling the middle of the frame, in a black and deep violet starry sky."
};
V.dv=async(k)=>{await V.vide();return V.go(V.DCV+V.DSV[k],[]);};
V.dvok=(k)=>V.garder('V_'+k+'.webp');

// Les 24 autres décors en hauteur (2026-12-10), même consigne V.DCV.
// Les 24 autres décors en hauteur (2026-12-09), même consigne V.DCV.
V.DSV2={
// --- Base ---
loft:"an industrial loft gym in the afternoon, smooth concrete floor; behind the empty spot a red brick wall with a tall arched window full of warm light; on the left a climbing rope hanging from a beam and a few kettlebells on the floor, on the right a wooden plyo box and a wall rack with jump ropes.",
sallesoir:"a modern gym at night, light wooden floor; on the left a dumbbell rack with round dumbbells, on the right a squat rack with a barbell, behind the empty spot a tall window showing city lights in a deep violet night, warm round hanging lamps glowing above.",
garage:"a tidy home garage gym, smooth concrete floor; behind the empty spot the garage door half open on a sunny suburban street; on the left a weight bench and a few kettlebells, on the right metal shelves with dumbbells and a towel, warm hanging light bulbs.",
chambre:"a bright bedroom in the morning, light wooden floor with a soft round rug in the middle; on the left a made bed with pillows and a soft throw, on the right a small wooden nightstand with a lamp and a potted plant, behind a window with sheer curtains and soft sunlight.",
salonsoir:"a cozy apartment living room in the evening, light wooden floor with a large soft rug in the middle; right behind the empty spot a low sofa with cushions, on the left a tall plant and a warm glowing floor lamp, on the right a bookshelf with books and a candle, a window above the sofa showing a lavender dusk sky over the city.",
studio:"a calm yoga studio, light wooden floor; behind the empty spot a large window with a view of green trees; on the left a stack of rolled yoga mats and round cushions, on the right a big plant in a pot and a wooden bench with folded towels, soft daylight.",
hotel:"a calm modern hotel room, soft carpet floor with a clear open space in the middle; on the left a neatly made bed with white pillows, on the right an armchair and a small desk with a lamp, behind a large window with a view of a sunny city, a small suitcase near the bed.",
piste:"an outdoor running track in the morning, the flat lavender-tinted track lanes with white lines in the foreground; behind the empty spot the green field and a goal, low stands on the right, trees on the left, soft golden sunlight.",
quai:"a calm riverside promenade in the morning, flat pale stone paving in the foreground; behind the empty spot a low iron railing and the river, an old stone bridge and softly lit old buildings on the far bank, a lamppost and a bench on the side, gentle morning haze.",
toits:"a rooftop terrace at dawn, wooden deck floor; behind the empty spot a railing and a calm city skyline, the sun just rising in a lavender and peach sky; on the left a potted olive tree, on the right a chimney and a water tank on a neighbouring roof.",
balcon:"a large apartment balcony at sunset, light wooden deck floor; behind the empty spot a glass railing and the city skyline below a peach and lavender sunset; on the left big potted plants, on the right a small round table with two chairs and string lights above.",
// --- Récompenses ---
foret:"a misty forest clearing in the early morning, flat mossy ground in the foreground; tall trees close on both sides, big roots and ferns, soft sunbeams falling through the mist right behind the empty spot.",
desert:"smooth sand dunes in the desert at sunset, flat compact sand in the foreground; tall soft dunes close behind on both sides, a huge peach and gold sun low just behind the empty spot in a lavender sky, a lone cactus on the side.",
sommet:"a flat rocky summit high in the mountains at sunrise, flat pale rock in the foreground; a small stone cairn on one side, a sea of clouds below and a big snowy peak glowing pink and gold right behind the empty spot.",
aurore:"a snowy plain at night under the northern lights, flat smooth snow in the foreground; snowy pine trees close on both sides, green and violet aurora waving tall across the starry sky right above the empty spot.",
lavande:"a lavender field in Provence at sunset, a flat dirt path area in the foreground; rows of purple lavender close on both sides leading to a small stone farmhouse and an olive tree behind, a warm golden sun low on the horizon.",
cerisiers:"a Japanese zen garden in spring, a flat wooden deck in the foreground; cherry blossom trees in full bloom close on both sides with falling pink petals, a small red arched bridge over a calm pond right behind the empty spot, a stone lantern on the side.",
nuages:"a stone terrace floating above a sea of soft clouds at sunrise, flat pale stone floor in the foreground; two low stone columns with small plants on both sides, a glowing golden sun rising out of the clouds right behind the empty spot in a lavender sky.",
plage:"a quiet sandy beach at golden hour, flat smooth sand in the foreground; a palm tree leaning in from one side, a beach umbrella and a towel on the other side, calm sea and gentle waves behind, a warm lavender and peach sky with the sun low.",
lac:"an alpine lakeside meadow at dawn, flat grass in the foreground; a calm mirror lake right behind the empty spot reflecting a big soft mountain, a small wooden pier and pine trees on the sides, lavender sky.",
serre:"a large glass greenhouse full of lush tropical plants, a flat tiled floor in the foreground; tall monstera and banana plants close on both sides, hanging vines and a white iron glass roof above, a small watering can, warm sunlight through the glass.",
lagon:"a wooden pier over a turquoise lagoon in the tropics, flat wooden planks in the foreground; crystal clear water on both sides, a thatched overwater bungalow on one side and a small island with palm trees right behind the empty spot, golden late afternoon light.",
cascade:"a tropical waterfall pool, a flat smooth stone platform in the foreground; a tall waterfall falling right behind the empty spot into a calm pool, lush jungle plants and big leaves close on both sides, soft mist and sunbeams.",
etoiles:"a rooftop observatory terrace at night, flat stone floor in the foreground; a white observatory dome on one side and a telescope on a tripod on the other side, a deep violet sky full of stars with the Milky Way rising right behind the empty spot."
};
V.dv2=async(k)=>{await V.vide();return V.go(V.DCV+V.DSV2[k],[]);};
