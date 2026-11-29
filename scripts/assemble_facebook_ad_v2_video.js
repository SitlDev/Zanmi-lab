const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ffmpegPath = '/opt/homebrew/bin/ffmpeg';

async function assembleVideo() {
    console.log('🎬 Assembling All-New V2 30-Second Facebook Video Ad with Post-Animation Vector Overlays...');

    const clipsDir = path.resolve('assets/facebook_ads_v2/clips');
    const overlaysDir = path.resolve('assets/facebook_ads_v2/overlays');
    const audioDir = path.resolve('assets/facebook_ads_v2/audio');
    const outDir = path.resolve('assets/facebook_ads_v2/videos');
    const publicDir = path.resolve('apps/web/public/assets/facebook_v2');

    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(publicDir, { recursive: true });

    const masterAudio = path.join(audioDir, 'voiceover_master_v2_30s.mp3');
    if (!fs.existsSync(masterAudio)) {
        throw new Error(`Master audio missing: ${masterAudio}`);
    }

    // Step 1: Standardize all 5 clips to 1080x1920, 30fps, 6.0s each with crisp vector overlay composite
    console.log('🎞️ Compositing crystal-clear vector overlays on 1080x1920 video clips @ 30fps...');
    const stdClips = [];
    for (let i = 1; i <= 5; i++) {
        const inClip = path.join(clipsDir, `scene_${i}.mp4`);
        const inOverlay = path.join(overlaysDir, `overlay_scene_${i}.png`);
        const stdClip = path.join(clipsDir, `scene_${i}_std.mp4`);

        if (!fs.existsSync(inClip)) {
            throw new Error(`Scene clip missing: ${inClip}`);
        }
        if (!fs.existsSync(inOverlay)) {
            throw new Error(`Scene overlay missing: ${inOverlay}`);
        }

        console.log(`  -> Rendering Scene ${i} with overlay...`);
        const cmd = `${ffmpegPath} -y -i "${inClip}" -i "${inOverlay}" -t 6.0 -filter_complex "[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30[vid];[1:v]scale=1080:1920[ovr];[vid][ovr]overlay=0:0[outv]" -map "[outv]" -c:v libx264 -preset fast -crf 18 -an "${stdClip}"`;
        execSync(cmd, { stdio: 'inherit' });
        stdClips.push(stdClip);
    }

    // Step 2: Create concat list file
    const concatListFile = path.join(clipsDir, 'concat_list.txt');
    const concatContent = stdClips.map(c => `file '${c}'`).join('\n');
    fs.writeFileSync(concatListFile, concatContent);

    // Step 3: Concat 5 video clips together (total 30.0s)
    const rawVideo30s = path.join(clipsDir, 'raw_stitched_30s.mp4');
    console.log('🔗 Concatenating 5 scenes into 30.0s master track...');
    execSync(`${ffmpegPath} -y -f concat -safe 0 -i "${concatListFile}" -c:v libx264 -crf 18 "${rawVideo30s}"`, { stdio: 'inherit' });

    // Step 4: Speed up voiceover slightly to fit exactly 30.0s and normalize volume
    console.log('🎙️ Adjusting voiceover timing and mastering audio...');
    const adjustedAudio = path.join(audioDir, 'voiceover_master_synced_30s.mp3');
    // Voiceover length is ~36s, atempo=1.21 fits perfectly into 30.0s with crisp, energetic speech
    execSync(`${ffmpegPath} -y -i "${masterAudio}" -filter:a "atempo=1.21,volume=1.25" -t 30.0 "${adjustedAudio}"`, { stdio: 'inherit' });

    // Step 5: Merge Master 9:16 Vertical Video (Stories / Reels / TikTok)
    const out9x16 = path.join(outDir, 'zanmi_facebook_ad_30s_9x16_v2_master.mp4');
    console.log('✨ Exporting 9:16 Vertical Master (1080x1920)...');
    execSync(`${ffmpegPath} -y -i "${rawVideo30s}" -i "${adjustedAudio}" -c:v copy -c:a aac -b:a 192k -shortest "${out9x16}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 9:16 V2 Master: ${out9x16} (${fs.statSync(out9x16).size} bytes)`);

    // Step 6: Export 1:1 Square Feed Master (1080x1080)
    const out1x1 = path.join(outDir, 'zanmi_facebook_ad_30s_1x1_v2_feed_master.mp4');
    console.log('✨ Exporting 1:1 Square Feed Master (1080x1080)...');
    execSync(`${ffmpegPath} -y -i "${out9x16}" -vf "crop=1080:1080:0:(in_h-1080)/2" -c:v libx264 -preset fast -crf 18 -c:a copy "${out1x1}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 1:1 V2 Feed Master: ${out1x1} (${fs.statSync(out1x1).size} bytes)`);

    // Step 7: Export 4:5 Mobile Portrait Feed Master (1080x1350)
    const out4x5 = path.join(outDir, 'zanmi_facebook_ad_30s_4x5_v2_feed_master.mp4');
    console.log('✨ Exporting 4:5 Portrait Feed Master (1080x1350)...');
    execSync(`${ffmpegPath} -y -i "${out9x16}" -vf "crop=1080:1350:0:(in_h-1350)/2" -c:v libx264 -preset fast -crf 18 -c:a copy "${out4x5}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 4:5 V2 Feed Master: ${out4x5} (${fs.statSync(out4x5).size} bytes)`);

    // Step 8: Copy to public directory for immediate web access
    const pub9x16 = path.join(publicDir, 'zanmi_facebook_ad_30s_9x16.mp4');
    const pub1x1 = path.join(publicDir, 'zanmi_facebook_ad_30s_1x1.mp4');
    const pub4x5 = path.join(publicDir, 'zanmi_facebook_ad_30s_4x5.mp4');
    fs.copyFileSync(out9x16, pub9x16);
    fs.copyFileSync(out1x1, pub1x1);
    fs.copyFileSync(out4x5, pub4x5);
    console.log(`✓ Synced to web public directory: ${pub9x16}, ${pub1x1}, ${pub4x5}`);

    console.log('\n======================================================');
    console.log('🎉 ALL-NEW V2 30-SECOND FACEBOOK AD VIDEOS (9:16, 1:1, 4:5) COMPLETE WITH CRYSTAL-CLEAR TEXT!');
    console.log('======================================================');
}

assembleVideo().catch(err => {
    console.error('❌ Assembly error:', err);
    process.exit(1);
});
