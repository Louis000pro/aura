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
