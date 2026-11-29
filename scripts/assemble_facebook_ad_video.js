const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ffmpegPath = '/opt/homebrew/bin/ffmpeg';

async function assembleVideo() {
    console.log('🎬 Assembling Final 30-Second Facebook Video Ad (9:16 and 1:1)...');

    const clipsDir = path.resolve('assets/facebook_ads/clips');
    const audioDir = path.resolve('assets/facebook_ads/audio');
    const outDir = path.resolve('assets/facebook_ads/videos');
    const publicDir = path.resolve('apps/web/public/assets/facebook');

    fs.mkdirSync(outDir, { recursive: true });
    fs.mkdirSync(publicDir, { recursive: true });

    const c1 = path.join(clipsDir, 'scene_1.mp4');
    const c2 = path.join(clipsDir, 'scene_2.mp4');
    const c3 = path.join(clipsDir, 'scene_3.mp4');
    const c4 = path.join(clipsDir, 'scene_4.mp4');
    const c5 = path.join(clipsDir, 'scene_5.mp4');
    const masterAudio = path.join(audioDir, 'voiceover_master_30s.mp3');

    // Verify all files exist
    const files = [c1, c2, c3, c4, c5, masterAudio];
    for (const f of files) {
        if (!fs.existsSync(f)) {
            throw new Error(`Required file missing: ${f}`);
        }
    }

    // Step 1: Standardize all 5 clips to 1080x1920, 30fps, 6.0 seconds each
    console.log('🎞️ Standardizing video clips to 1080x1920 @ 30fps...');
    const stdClips = [];
    for (let i = 1; i <= 5; i++) {
        const inClip = path.join(clipsDir, `scene_${i}.mp4`);
        const stdClip = path.join(clipsDir, `scene_${i}_std.mp4`);
        execSync(`${ffmpegPath} -y -i "${inClip}" -t 6.0 -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,fps=30" -c:v libx264 -preset fast -crf 18 -an "${stdClip}"`, { stdio: 'inherit' });
        stdClips.push(stdClip);
    }

    // Step 2: Create concat list file
    const concatListFile = path.join(clipsDir, 'concat_list.txt');
    const concatContent = stdClips.map(c => `file '${c}'`).join('\n');
    fs.writeFileSync(concatListFile, concatContent);

    // Step 3: Concat 5 video clips together (total ~30.0s)
    const rawVideo30s = path.join(clipsDir, 'raw_stitched_30s.mp4');
    console.log('🔗 Concatenating 5 scenes...');
    execSync(`${ffmpegPath} -y -f concat -safe 0 -i "${concatListFile}" -c:v libx264 -crf 18 "${rawVideo30s}"`, { stdio: 'inherit' });

    // Step 4: Speed up voiceover to fit exactly 30s and mix with ambient bed
    console.log('🎙️ Adjusting voiceover timing and mastering audio...');
    const adjustedAudio = path.join(audioDir, 'voiceover_master_synced_30s.mp3');
    // Using atempo filter to fit voiceover perfectly into 30.0s
    execSync(`${ffmpegPath} -y -i "${masterAudio}" -filter:a "atempo=1.11,volume=1.25" -t 30.0 "${adjustedAudio}"`, { stdio: 'inherit' });

    // Step 5: Merge Master 9:16 Vertical Video (Reels / Stories)
    const out9x16 = path.join(outDir, 'zanmi_facebook_ad_30s_9x16_master.mp4');
    console.log('✨ Exporting 9:16 Vertical Master (1080x1920)...');
    execSync(`${ffmpegPath} -y -i "${rawVideo30s}" -i "${adjustedAudio}" -c:v copy -c:a aac -b:a 192k -shortest "${out9x16}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 9:16 Master: ${out9x16} (${fs.statSync(out9x16).size} bytes)`);

    // Step 6: Export 1:1 Square Feed Version (1080x1080)
    const out1x1 = path.join(outDir, 'zanmi_facebook_ad_30s_1x1_feed_master.mp4');
    console.log('✨ Exporting 1:1 Square Feed Master (1080x1080)...');
    execSync(`${ffmpegPath} -y -i "${out9x16}" -vf "crop=1080:1080:0:(in_h-1080)/2" -c:v libx264 -preset fast -crf 18 -c:a copy "${out1x1}"`, { stdio: 'inherit' });
    console.log(`✓ Saved 1:1 Feed Master: ${out1x1} (${fs.statSync(out1x1).size} bytes)`);

    // Copy to public directory for immediate web access
    const pub9x16 = path.join(publicDir, 'zanmi_facebook_ad_30s_9x16.mp4');
    const pub1x1 = path.join(publicDir, 'zanmi_facebook_ad_30s_1x1.mp4');
    fs.copyFileSync(out9x16, pub9x16);
    fs.copyFileSync(out1x1, pub1x1);
    console.log(`✓ Synced to web public directory: ${pub9x16} & ${pub1x1}`);

    console.log('\n======================================================');
    console.log('🎉 30-SECOND MASTER FACEBOOK AD VIDEOS READY FOR CAMPAIGN!');
    console.log('======================================================');
}

assembleVideo().catch(err => {
    console.error('❌ Assembly error:', err);
    process.exit(1);
});
