# Landing page

`index.html` is the landing page for the nature accounting work on GLEN, live at https://nature-policy.nrp-nautilus.io. The site serves this folder at its root and `app/` at `/screen/`, so the page links to the plot screen at `screen/` and its map reads the example plots from `screen/data/`. To preview it, assemble the site as the repository README describes; the map needs the page to be served, not opened as a file.

## Files

| File | What it is |
|---|---|
| `index.html` | The landing page. Its scroll section lights, on a drawn stack of the maps, the maps each method reads |
| `blocks.js` | The eight maps (blocks), the methods that use them with their sources and questions, and the drawn stack. The page and the film both read it, so they tell the same story |
| `film.html` | The tour and the film: a 100-second storyboard in the style of the ca-wolves and Wyoming films. The framework's name comes first at top centre, then the method in plain words and its question, with the stack on the right. In a browser it plays as a tour, as on the ca-wolves site: readers can pause and seek it, stop it to explore the map (any drag, scroll or pinch stops it too), or open the app with the example farms loaded (`screen/?example`) |
| `storyboard.json` | The film's shots: the camera, the map layers that fade in and out, and the method each shot shows |
| `stage.js` | The film's map: satellite imagery, terrain, a globe, the H3 grid and every layer the app reads, from the lab's catalog (COGs through titiler, boundaries from PMTiles) |

The film reads the example plots from `screen/data/`, so preview it from the assembled site.

## Recording the film

`film.html?capture=1` exposes `window.anim` as glen-videos' storyboard recorder expects: `ready`, `setState`, `setCaption`, `jumpTo` and `frameReady`, with `setTime`, `setFilter`, `setTrail` and `setWolfTrail` doing nothing, since the recorder in ca-wolves still calls them. `window.anim.seek(t)` draws any moment, for checking frames without the recorder. The film is 100 seconds at 1920 by 1080. In capture mode the tour's controls are hidden and nothing plays on its own.

`render/job.py` writes the Armada job that records it on a cirrus GPU slice, filming the deployed page, so deploy first:

```sh
python3 landing/render/job.py            # needs the rclone remote `mirror`
armadactl -c cirrus submit landing/render/film-nature-accounting-<stamp>.yaml
```

The film goes to https://s3.carlboettiger.info/glen-videos/films/nature-accounting/<stamp>/film-web.mp4. Add the take to glen-videos' `videos/README.md`. Raster tiles come from titiler, which can answer a busy moment with a 504, so `stage.js` retries them.

## Next steps

1. **Record the film** as above, and use it for slides and social media.
2. **Record app clips.** Use glen-videos' scripted session recorder to film the app: upload the example plots, change the land use class and watch the results move. Put a clip in each audience panel.
3. **Credibility.** Add a methods page that links each method's source document, and named partners once they agree to be named. Do not add client logos or quotes we do not have.
