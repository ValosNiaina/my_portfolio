# Decorative 3D objects

The images in `public/decor` are original models, built and rendered with Blender from the scripts here
(no third-party assets). The site never runs any of this: it only serves the WebP files.

```
pip install bpy numpy scipy pillow
python textures.py /tmp/tex            # leaf textures
python screen.py /tmp/tex/screen.png   # artwork shown on the pen display
for o in plant-back plant-front plant-pot kamvas stylus swatches leaf-monstera leaf-ovate sprig; do
  python render.py $o /tmp/raw/$o.png 1400 160 /tmp/tex
done
python post.py /tmp/raw ../../public/decor
```

- The pen display follows Huion's published Kamvas 13 (GS1331) figures: 366.5 x 217.4 x 11.8 mm body, 293.76 x 165.24 mm
  active area, eight keys on the left (six round, two larger ones in the middle). The pen is modelled on the PW517.
- Placement, size and motion: `src/components/ui/Decor.tsx` and the `.decor-*` rules in `src/app/globals.css`.
- After a change of image size, update `w` / `h` in `Decor.tsx`.
