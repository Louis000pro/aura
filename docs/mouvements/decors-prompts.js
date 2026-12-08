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
