import * as THREE from '../lib/three.module.js';

// 加载地形的函数：接受一个 HTML File（TIFF）或 URL 字符串
async function loadTerrain(scene, fileOrUrl) {
    console.log('开始加载 TIFF 地形...');
    try {
        // 动态加载本地拷贝的 geotiff 库（请先把 `geotiff.browser.min.js` 放到 `code/lib/`）
        const GeoTIFFModule = await import('../lib/geotiff.browser.min.js');
        const GeoTIFF = GeoTIFFModule.default || GeoTIFFModule;

        let arrayBuffer;
        if (typeof fileOrUrl === 'string') {
            const r = await fetch(fileOrUrl);
            arrayBuffer = await r.arrayBuffer();
        } else {
            // File 对象
            arrayBuffer = await fileOrUrl.arrayBuffer();
        }

        const tiff = await GeoTIFF.fromArrayBuffer(arrayBuffer);
        const image = await tiff.getImage();
        const width = image.getWidth();
        const height = image.getHeight();
        const rasters = await image.readRasters({ interleave: true });

        // rasters 可能是单波段或多波段，取第一个波段作为高度
        const samples = rasters;
        // 构建 PlaneGeometry，分段为 width-1, height-1
        const geometry = new THREE.PlaneGeometry(width, height, width - 1, height - 1);

        const position = geometry.attributes.position;
        // geometry 的顶点顺序与 TIFF raster 可能需要翻转或转置，下面做简单映射：
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const idx = (y * width + x);
                const sampleVal = samples[idx] || 0;
                const vertIndex = idx * 3 + 2; // z 分量在 position.array 的偏移
                // 缩放高度以便可视化（可根据数据范围调整）
                position.array[vertIndex] = sampleVal * 0.01; // scale factor
            }
        }
        position.needsUpdate = true;
        geometry.computeVertexNormals();

        const material = new THREE.MeshStandardMaterial({ color: 0x88cc88, wireframe: false, side: THREE.DoubleSide });
        const mesh = new THREE.Mesh(geometry, material);
        // 平面默认朝 Z+，旋转使其水平
        mesh.rotateX(-Math.PI / 2);
        // 清除场景中旧的地形（不删除灯光）
        // 仅移除自定义标记对象
        scene.add(mesh);
        console.log(`TIFF 地形加载完成：${width} x ${height}`);
    } catch (err) {
        console.error('加载 TIFF 失败：', err);
    }
}

export { loadTerrain };