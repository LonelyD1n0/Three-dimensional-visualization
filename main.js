// 使用 CDN 版本的 three.js，避免缺失本地依赖导致模块导入失败
import * as THREE from './lib/three.module.js';
import { initScene } from './modules/sceneManager.js';
import { loadTerrain } from './modules/terrainLoader.js';
import { loadSegyData } from './modules/segyLoader.js';

// 当网页全部加载完成后，再执行里面的代码
window.addEventListener('DOMContentLoaded', (event) => {
    console.log('程序启动！');

    // 1. 初始化3D场景（调用sceneManager.js里的函数）
    const { scene, camera, renderer } = initScene();

    // 2. 获取HTML中的按钮和文件输入
    const terrainButton = document.getElementById('show-terrain');
    const segyButton = document.getElementById('show-segy');
    const terrainFileInput = document.getElementById('terrain-file');
    const segyFileInput = document.getElementById('segy-file');

    // 3. 为“显示地形”按钮添加点击事件
    terrainButton.addEventListener('click', function() {
        console.log("加载地形...");
        // 从文件输入获取选择的 TIFF 文件
        const file = terrainFileInput.files[0];
        if (!file) {
            console.error('请先选择一个 TIFF 文件（data 文件夹下或本地）。');
            return;
        }
        // 调用terrainLoader.js里的函数来创建地形（传入 File 对象）
        loadTerrain(scene, file);
    });

    // 4. 为“显示SEGY数据”按钮添加点击事件
    segyButton.addEventListener('click', function() {
        console.log("加载SEGY数据...");
        const file = segyFileInput.files[0];
        if (!file) {
            console.error('请先选择一个 SEGY 文件（data 文件夹下或本地）。');
            return;
        }
        // 调用segyLoader.js里的函数来显示地震数据（传入 File 对象）
        loadSegyData(scene, file);
    });
});