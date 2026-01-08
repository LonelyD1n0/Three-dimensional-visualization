import * as THREE from '../lib/three.module.js';

// 加载 SEGY 数据的函数：接受 File 对象或 URL 字符串
async function loadSegyData(scene, fileOrUrl) {
    console.log('开始加载 SEGY...');
    try {
        let arrayBuffer;
        if (typeof fileOrUrl === 'string') {
            const r = await fetch(fileOrUrl);
            arrayBuffer = await r.arrayBuffer();
        } else {
            arrayBuffer = await fileOrUrl.arrayBuffer();
        }

        const dv = new DataView(arrayBuffer);
        const fileSize = arrayBuffer.byteLength;
        console.log('SEGY 文件大小（字节）:', fileSize);

        // 读出文本头（3200 bytes），尽可能作为 ASCII 打印
        const textDecoder = new TextDecoder('ascii');
        const textHeader = textDecoder.decode(arrayBuffer.slice(0, 3200));
        console.log('SEGY 文本头（首 3200 字节）:', textHeader.slice(0, 200));

        // 读取二进制头的一些字段：样本数和样本格式码的位置在二进制头
        // SEGY binary header starts at offset 3200 (0-based).
        const binHeaderOffset = 3200;
        const samplesPerTrace = dv.getInt16(binHeaderOffset + 20, false); // bytes 3217-3218 (big-endian)
        const sampleFormatCode = dv.getInt16(binHeaderOffset + 24, false); // bytes 3225-3226
        console.log('每道样本数（猜测）:', samplesPerTrace, '样本格式码（猜测）:', sampleFormatCode);

        // 如果样本格式是 5（IEEE float），我们可以解析并渲染为二维幅值图
        // 这里做一个安全检查并回退到占位显示
        let rendered = false;

        // Helper: convert IBM 4-byte float to IEEE float
        function ibmToFloat(ibmUint) {
            if (ibmUint === 0) return 0.0;
            const sign = (ibmUint >>> 31) & 0x1;
            let exponent = (ibmUint >>> 24) & 0x7f;
            let fraction = ibmUint & 0x00ffffff;
            if (fraction === 0) return 0.0;
            // normalize fraction to [0,1)
            let mantissa = fraction / 0x01000000; // fraction / 2^24
            // IBM exponent base is 16, bias 64
            const power = exponent - 64;
            const value = mantissa * Math.pow(16, power);
            return sign ? -value : value;
        }

        if (samplesPerTrace > 0) {
            const traceHeaderSize = 240;
            const traces = [];
            let offset = 3600; // 3200 + 400 binary header = 3600

            while (true) {
                if (offset + traceHeaderSize > fileSize) break;
                // examine whether we have enough for samples
                // sample size depends on format
                let sampleSize = 4; // default 4 bytes per sample for common formats
                if (sampleFormatCode === 3) sampleSize = 2; // 2-byte int
                else if (sampleFormatCode === 2) sampleSize = 4; // 4-byte int
                else if (sampleFormatCode === 5) sampleSize = 4; // IEEE float
                else if (sampleFormatCode === 1) sampleSize = 4; // IBM float

                const bytesNeeded = traceHeaderSize + samplesPerTrace * sampleSize;
                if (offset + bytesNeeded > fileSize) break;

                offset += traceHeaderSize; // skip trace header
                const trace = new Float32Array(samplesPerTrace);

                if (sampleFormatCode === 5) {
                    // IEEE float32, big-endian
                    for (let i = 0; i < samplesPerTrace; i++) {
                        trace[i] = dv.getFloat32(offset + i * 4, false);
                    }
                } else if (sampleFormatCode === 1) {
                    // IBM float 4-byte big-endian
                    for (let i = 0; i < samplesPerTrace; i++) {
                        const ibm = dv.getUint32(offset + i * 4, false);
                        trace[i] = ibmToFloat(ibm);
                    }
                } else if (sampleFormatCode === 3) {
                    // 2-byte integer
                    for (let i = 0; i < samplesPerTrace; i++) {
                        trace[i] = dv.getInt16(offset + i * 2, false);
                    }
                } else if (sampleFormatCode === 2) {
                    // 4-byte integer
                    for (let i = 0; i < samplesPerTrace; i++) {
                        trace[i] = dv.getInt32(offset + i * 4, false);
                    }
                } else {
                    // Unknown format: attempt IEEE as fallback
                    for (let i = 0; i < samplesPerTrace; i++) {
                        trace[i] = dv.getFloat32(offset + i * 4, false);
                    }
                }

                traces.push(trace);
                offset += samplesPerTrace * sampleSize;
            }

            console.log('解析到道数：', traces.length);

            if (traces.length > 0) {
                const w = traces.length;
                const h = samplesPerTrace;
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                const img = ctx.createImageData(w, h);

                let min = Infinity, max = -Infinity;
                for (let tx = 0; tx < traces.length; tx++) {
                    const tr = traces[tx];
                    for (let s = 0; s < h; s++) {
                        const v = tr[s];
                        if (v < min) min = v;
                        if (v > max) max = v;
                    }
                }
                const range = max - min || 1;

                for (let x = 0; x < w; x++) {
                    const tr = traces[x];
                    for (let y = 0; y < h; y++) {
                        const v = tr[y];
                        const norm = Math.floor(((v - min) / range) * 255);
                        const px = (y * w + x) * 4;
                        img.data[px + 0] = norm;
                        img.data[px + 1] = norm;
                        img.data[px + 2] = norm;
                        img.data[px + 3] = 255;
                    }
                }
                ctx.putImageData(img, 0, 0);

                const tex = new THREE.CanvasTexture(canvas);
                const geometry = new THREE.PlaneGeometry(w / 100, h / 100);
                const material = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
                const mesh = new THREE.Mesh(geometry, material);
                mesh.rotateX(-Math.PI / 2);
                scene.add(mesh);
                rendered = true;
                console.log('SEGY 幅值图渲染完成');
            }
        }

        if (!rendered) {
            const geometry = new THREE.BoxGeometry(1, 1, 1);
            const material = new THREE.MeshPhongMaterial({ color: 0xff0000 });
            const cube = new THREE.Mesh(geometry, material);
            scene.add(cube);
            console.warn('SEGY 未能直接渲染（头信息或格式不支持）。已显示占位物体。');
        }
    } catch (err) {
        console.error('加载/解析 SEGY 失败：', err);
    }
}

export { loadSegyData };