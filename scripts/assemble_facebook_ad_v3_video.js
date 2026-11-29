const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ffmpegPath = '/opt/homebrew/bin/ffmpeg';

async function assembleV3() {
    console.log('===========================================================');
    console.log('🎬 Assembling Facebook Ad V3 (~30s Pacing, Real UI, Clean Text)...');
    console.log('===========================================================');

    const clipsDir = path.resolve('assets/facebook_ads_v3/clips');
    const overlaysDir = path.resolve('assets/facebook_ads_v3/overlays');
    const audioDir = path.resolve('assets/facebook_ads_v3/audio');
    const outDir = path.resolve('assets/facebook_ads_v3/videos');
    const publicDir = path.resolve('apps/web/public/assets/facebook_v3');

    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(publicDir, { recursive: true });

    // Scene timing plan (Total: ~30.0 seconds)
    const sceneConfig = [
        { id: 1, name: 'Scene 1: Couple Laughing', duration: 5.8 },
        { id: 2, name: 'Scene 2: Older Couple 50s', duration: 5.1 },
        { id: 3, name: 'Scene 3: Man on Porch Chat', duration: 5.1 },
        { id: 4, name: 'Scene 4: Voice Call', duration: 4.5 },
        { id: 5, name: 'Scene 5: Lady in Bed & Hardware', duration: 5.1 },
        { id: 6, name: 'Scene 6: Outro & Start Free', duration: 4.5 }
    ];

    console.log('🎞️ Step 1: Standardizing & compositing 6 scenes (1080x1920 @ 30fps)...');
    const stdClips = [];

    for (const sc of sceneConfig) {
        const inClip = path.join(clipsDir, `clip_scene_${sc.id}.mp4`);
        const inOverlay = path.join(overlaysDir, `overlay_scene_${sc.id}.png`);
        const inAudio = path.join(audioDir, `scene_${sc.id}.mp3`);
        const stdClip = path.join(clipsDir, `scene_${sc.id}_std.mp4`);

        if (!fs.existsSync(inClip)) throw new Error(`Missing clip: ${inClip}`);
        if (!fs.existsSync(inOverlay)) throw new Error(`Missing overlay: ${inOverlay}`);
        if (!fs.existsSync(inAudio)) throw new Error(`Missing audio: ${inAudio}`);

        console.log(`  -> Processing [${sc.id}/6] ${sc.name} (${sc.duration}s)...`);

        const cmd = `${ffmpegPath} -y -stream_loop -1 -i "${inClip}" -i "${inOverlay}" -i "${inAudio}" -t ${sc.duration} -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30[vid];[1:v]scale=1080:1920[ovr];[vid][ovr]overlay=0:0[outv];[2:a]atempo=1.13,volume=1.3,afade=t=out:st=${sc.duration - 0.3}:d=0.3[outa]" -map "[outv]" -map "[outa]" -c:v libx264 -preset fast -crf 18 -c:a aac -b:a 192k "${stdClip}"`;
        execSync(cmd, { stdio: 'inherit' });
        stdClips.push(stdClip);
    }

    // Step 2: Create concat list file
    console.log('\n🔗 Step 2: Concatenating all 6 scenes into 30.0s master...');
    const concatListFile = path.join(clipsDir, 'concat_list_v3.txt');
    const concatContent = stdClips.map(c => `file '${c}'`).join('\n');
    fs.writeFileSync(concatListFile, concatContent);

    const rawStitched = path.join(clipsDir, 'raw_stitched_v3_30s.mp4');
    execSync(`${ffmpegPath} -y -f concat -safe 0 -i "${concatListFile}" -c copy "${rawStitched}"`, { stdio: 'inherit' });

    // Step 3: Master 9:16 Vertical Video with audio mastering
    console.log('\n✨ Step 3: Exporting 9:16 Vertical Master (1080x1920)...');
    const master9x16 = path.join(outDir, 'zanmi_facebook_ad_30s_9x16_v3_master.mp4');
    execSync(`${ffmpegPath} -y -i "${rawStitched}" -c:v copy -af "volume=1.1,alimiter=limit=0.95" -c:a aac -b:a 192k "${master9x16}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 9:16 V3 Master: ${master9x16} (${fs.statSync(master9x16).size} bytes)`);

    // Step 4: Export 1:1 Square Feed Master (1080x1080)
    console.log('\n✨ Step 4: Exporting 1:1 Square Feed Master (1080x1080)...');
    const out1x1 = path.join(outDir, 'zanmi_facebook_ad_30s_1x1_v3_feed_master.mp4');
    execSync(`${ffmpegPath} -y -i "${master9x16}" -vf "crop=1080:1080:0:(in_h-1080)/2" -c:v libx264 -preset fast -crf 18 -c:a copy "${out1x1}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 1:1 V3 Feed Master: ${out1x1} (${fs.statSync(out1x1).size} bytes)`);

    // Step 5: Export 4:5 Portrait Feed Master (1080x1350)
    console.log('\n✨ Step 5: Exporting 4:5 Portrait Feed Master (1080x1350)...');
    const out4x5 = path.join(outDir, 'zanmi_facebook_ad_30s_4x5_v3_feed_master.mp4');
    execSync(`${ffmpegPath} -y -i "${master9x16}" -vf "crop=1080:1350:0:(in_h-1350)/2" -c:v libx264 -preset fast -crf 18 -c:a copy "${out4x5}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 4:5 V3 Feed Master: ${out4x5} (${fs.statSync(out4x5).size} bytes)`);

    // Step 6: Sync to public directory for immediate web serving
    console.log('\n🚀 Step 6: Syncing all masters to web public assets...');
    const pub9x16 = path.join(publicDir, 'zanmi_facebook_ad_30s_9x16.mp4');
    const pub1x1 = path.join(publicDir, 'zanmi_facebook_ad_30s_1x1.mp4');
    const pub4x5 = path.join(publicDir, 'zanmi_facebook_ad_30s_4x5.mp4');
    fs.copyFileSync(master9x16, pub9x16);
    fs.copyFileSync(out1x1, pub1x1);
    fs.copyFileSync(out4x5, pub4x5);
    console.log(`✓ Copied: ${pub9x16}`);
    console.log(`✓ Copied: ${pub1x1}`);
    console.log(`✓ Copied: ${pub4x5}`);

    console.log('\n======================================================');
    console.log('🎉 HIGH-PRODUCTION FACEBOOK VIDEO AD V3 PIPELINE COMPLETE!');
    console.log('======================================================');
}

assembleV3().catch(err => {
    console.error('Fatal assembly error:', err);
    process.exit(1);
});
