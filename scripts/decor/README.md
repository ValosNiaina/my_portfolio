# Decorative 3D objects

The images in `public/decor` are original models, built and rendered with Blender from the scripts here
(no third-party assets). The site never runs any of this: it only serves the WebP files.

```
pip install bpy numpy scipy pillow
python textures.py /tmp/tex            # leaf textures
python screen.py /tmp/tex/screen.png   # artwork shown on the pen display
for o in plant-back plant-front plant-pot kamvas stylus swatches leaf-monstera leaf-ovate sprig; do
  python render.py $o /tmp/raw/$o.png 1200 96 /tmp/tex
done
python post.py /tmp/raw ../../public/decor
```

- The pen display follows Huion's technical drawing and photos of the Kamvas 13 (GS1331): 366.5 x 217.4 x 11.8 mm body,
  293.76 x 165.24 mm active area, key strip on the left (six round keys, a split capsule, power button), logo on the right.
  The pen follows the photos of the PW517.
- `*-shadow.webp` are the cast shadows, made by `post.py`; their strength per theme is set in `globals.css`.
- Placement, size and motion: `src/components/ui/Decor.tsx` and the `.decor-*` rules in `src/app/globals.css`.
- After a change of image size, update `w` / `h` in `Decor.tsx`.
