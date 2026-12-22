# Cocoa chat video

A recorded live session in the app's chat that tells the story of the Wallacea study (SchmidtDSE/wallacea, `explorer/BASKET.md` and `explorer/notes/`): most global maps cannot tell cocoa farms from protected forest in the Peruvian Amazon. The camera flies to the Ucayali moist forests with the cocoa probability map and the protected areas on, and the chat agent answers three questions, on mean species abundance, human modification and canopy height, on how land cover maps class the cocoa, and on bird records. The time the agent spends working is sped up.

The recorder is the scripted session recorder of SchmidtDSE/glen-videos (`docs/recorders.md`), copied from boettiger-lab/wyoming-public-demo `animation/tutorial/`, with the caption and badge positions moved for this app's 560 px sidebar.

| File | Use |
|---|---|
| `cocoa-chat.json` | the session script: setup, camera flight, the three questions and the closing card |
| `cocoa-chat-captions.json` | captions, timed from the script's marks |
| `record_session.py` | records the session in the live app, with this branch's `app/layers-input.json` in place of the deployed one |
| `compose.py` | cuts the film, speeds up the agent's work and burns the captions |
| `retime.py` | sets the pace of stretches between marks on a clean cut |
| `cirrus/job.py`, `cirrus/tutorial-job.sh` | write and run the Armada job that records on a GPU slice on cirrus |

Record on cirrus, never in the Jupyter pod. The job runs on a GB10 by default: Wyoming takes there got about 30 frames a second from the screencast, against about 19 on the shared RTX 8000 slice, where the first take's flight juddered. Camera flights are recorded with `slow` 4, four times slower than they play, so the film has enough frames for them.

```sh
python3 animation/tutorial/cirrus/job.py <commit>
armadactl -c cirrus submit animation/tutorial/cirrus/cocoa-chat-<commit>.yaml
```

The job uploads `film.mp4`, `clean.mp4`, `clean.json`, `events.json` and `record.log` to `tutorials/nature-policy/<commit>/` in the `glen-videos` bucket, readable at https://s3.carlboettiger.info/glen-videos/tutorials/nature-policy/<commit>/. To change the captions without recording again, run `compose.py clean.json cocoa-chat-captions.json film.mp4`.

The chat's answers come live from the model and differ between takes, so check the answers against the captions before using a take.
