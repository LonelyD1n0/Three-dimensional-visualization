import * as THREE from '../lib/three.module.js';

// 初始化3D场景的函数
function initScene() {
    // 创建场景（舞台）
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf0f0f0); // 设置背景色为浅灰色

    // 创建相机（观众的眼睛）
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5; // 把相机往后移动一点，不然物体就在眼睛里了

    // 创建渲染器（负责把3D场景画到网页上）
    const renderer = new THREE.WebGLRenderer();
    renderer.setSize(window.innerWidth, window.innerHeight);
    // 把渲染器生成的画布（canvas）添加到网页的container里
    document.getElementById('canvas-container').appendChild(renderer.domElement);

    // 添加灯光（舞台上要有光才能看清）
    const ambientLight = new THREE.AmbientLight(0x404040); // 柔和的环境光
    scene.add(ambientLight);
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.5); // 定向光，产生阴影
    directionalLight.position.set(1, 1, 1);
    scene.add(directionalLight);

    // 动画循环：让画面动起来（比如旋转模型）
    function animate() {
        requestAnimationFrame(animate);
        renderer.render(scene, camera);
    }
    animate();

    // 把这个函数内部创建的重要对象返回给main.js使用
    return { scene, camera, renderer };
}

export { initScene };