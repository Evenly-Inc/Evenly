# blender -b --factory-startup -P assemble.py -- <folder with pictures> <out.mp4>
import bpy,sys,os
d,o=sys.argv[sys.argv.index('--')+1:];fs=sorted(f for f in os.listdir(d) if f.endswith('.jpg'));s=bpy.context.scene
se=s.sequence_editor_create();st=se.strips if hasattr(se,'strips') else se.sequences
im=st.new_image('b',os.path.join(d,fs[0]),1,1)
for f in fs[1:]:im.elements.append(f)
st.new_sound('g',os.path.join(os.path.dirname(os.path.abspath(__file__)),os.environ.get('SOUND','sound.wav')),2,1)
s.frame_start=1;s.frame_end=len(fs);r=s.render;r.fps=30;r.resolution_x=1080;r.resolution_y=1920;r.resolution_percentage=100
s.view_settings.view_transform='Standard';s.sequencer_colorspace_settings.name='sRGB'
i=r.image_settings
if hasattr(i,'media_type'):i.media_type='VIDEO'
i.file_format='FFMPEG';f=r.ffmpeg;f.format='MPEG4';f.codec='H264';f.constant_rate_factor='HIGH';f.ffmpeg_preset='GOOD';f.gopsize=30;f.audio_codec='AAC';f.audio_bitrate=192;f.audio_mixrate=48000
r.filepath=o;r.use_file_extension=False;r.use_sequencer=True;bpy.ops.render.render(animation=True);print('done',len(fs))
