document.addEventListener('DOMContentLoaded', async () => {
    const preloader = document.getElementById('preloader');
    const imageUpload = document.getElementById('imageUpload');
    const detectBtn = document.getElementById('detectBtn');
    const drawOutlineBtn = document.getElementById('drawOutlineBtn');
    const create3DSplineBtn = document.getElementById('create3DSplineBtn');
    const inputCanvas = document.getElementById('inputCanvas');
    const resultText = document.getElementById('resultText');
    const objectDetectionResult = document.getElementById('objectDetectionResult');
    const ctx = inputCanvas.getContext('2d');

    // Physics playground elements
    const startPhysicsBtn = document.getElementById('startPhysicsBtn');
    const physicsSettings = document.querySelector('.physics-settings');
    const gravitySlider = document.getElementById('gravitySlider');
    const bounceSlider = document.getElementById('bounceSlider');
    const addBallBtn = document.getElementById('addBallBtn');
    const addCubeBtn = document.getElementById('addCubeBtn');
    const resetObjectsBtn = document.getElementById('resetObjectsBtn');
    
    // Animation controls
    const animationPresets = document.querySelectorAll('.animation-preset');
    const soundToggle = document.getElementById('soundToggle');
    const particlesToggle = document.getElementById('particlesToggle');
    
    // Get LLM elements
    const llmPromptInput = document.getElementById('llmPromptInput');
    const generateWithLLMBtn = document.getElementById('generateWithLLMBtn');
    const llmExamples = document.querySelectorAll('.llm-example');
    const processingSteps = document.querySelectorAll('.step');

    let detectedPose = null;
    let detectedObjects = null;
    let originalImage = null;
    
    // Physics and collision variables
    let physicsWorld;
    let physicsObjects = [];
    let currentScene;
    let characterMesh;
    let characterBones = [];
    let animationPreset = 'bounce'; // Default animation
    let isPhysicsActive = false;
    
    // Sound effects for collisions (create with Web Audio API)
    let audioContext;
    let collisionSounds = {};

    // Color scheme for keypoints
    const keypointColors = {
        'nose': 'red',
        'left_eye': 'blue',
        'right_eye': 'green',
        'left_ear': 'purple',
        'right_ear': 'orange',
        'left_shoulder': 'yellow',
        'right_shoulder': 'cyan',
        'left_elbow': 'magenta',
        'right_elbow': 'lime',
        'left_wrist': 'pink',
        'right_wrist': 'brown',
        'left_hip': 'teal',
        'right_hip': 'navy',
        'left_knee': 'maroon',
        'right_knee': 'olive',
        'left_ankle': 'silver',
        'right_ankle': 'gold'
    };

    // Set up LLM example clicks
    llmExamples.forEach(example => {
        example.addEventListener('click', () => {
            llmPromptInput.value = example.textContent;
        });
    });

    // Reset processing steps
    function resetProcessingSteps() {
        processingSteps.forEach(step => {
            step.classList.remove('active');
        });
    }

    // Update processing step
    function updateProcessingStep(stepId) {
        resetProcessingSteps();
        document.getElementById(stepId).classList.add('active');
    }

    // Load models
    const poseModel = await poseDetection.createDetector(
        poseDetection.SupportedModels.MoveNet
    );
    const objectModel = await cocoSsd.load();

    function clearPreviousResults() {
        objectDetectionResult.innerHTML = '';
        resultText.textContent = '';
        document.querySelectorAll('.hand-box, .object-box').forEach(box => box.remove());
    }

    // Load default image
    function loadDefaultImage() {
        preloader.style.display = 'flex'; // Show preloader
        originalImage = new Image();
        originalImage.crossOrigin = "Anonymous";
        originalImage.onload = async () => {
            inputCanvas.width = originalImage.width;
            inputCanvas.height = originalImage.height;
            ctx.drawImage(originalImage, 0, 0, originalImage.width, originalImage.height);
            clearPreviousResults();
            await create3DSplineFromOutline(originalImage.src);
            preloader.style.display = 'none'; // Hide preloader after processing
        };
        originalImage.onerror = () => {
            preloader.style.display = 'none'; // Hide preloader on error
            console.error('Error loading default image');
        };
        originalImage.src = 'https://i.ibb.co/VWs13CQJ/processed-image.png';
    }

    // Call loadDefaultImage when the page loads
    loadDefaultImage();

    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();

        reader.onload = (event) => {
            originalImage = new Image();
            originalImage.onload = () => {
                inputCanvas.width = originalImage.width;
                inputCanvas.height = originalImage.height;
                ctx.drawImage(originalImage, 0, 0, originalImage.width, originalImage.height);
                
                clearPreviousResults();
            };
            originalImage.src = event.target.result;
        };

        reader.readAsDataURL(file);
    });

    // Improved function to generate an image using LLM
    async function generateImageWithLLM() {
        if (!llmPromptInput.value.trim()) {
            alert('Please enter a description for the character');
            return;
        }

        try {
            preloader.style.display = 'flex';
            preloader.querySelector('.preloader-text').textContent = 'Generating character...';
            
            updateProcessingStep('step-generate');

            // Enhanced prompt with more specific background instructions
            const enhancedPrompt = `${llmPromptInput.value.trim()}. The character should be on a solid light blue background (#add8e6). Make the character stand out clearly against the background with simple black outlines. Make the character take up most of the image with a simple cartoon style.`;
            
            // Generate image using LLM
            const result = await websim.imageGen({
                prompt: enhancedPrompt,
                aspect_ratio: "1:1",
                seed: Math.floor(Math.random() * 1000) // Random seed for variety
            });

            if (result.url) {
                // Load the generated image
                preloader.querySelector('.preloader-text').textContent = 'Processing character...';
                updateProcessingStep('step-process');
                
                originalImage = new Image();
                originalImage.crossOrigin = "Anonymous";
                originalImage.onload = async () => {
                    // Process the image to remove background
                    await processGeneratedImage(originalImage);
                };
                originalImage.onerror = () => {
                    preloader.style.display = 'none';
                    alert('Error loading generated image');
                };
                originalImage.src = result.url;
            } else {
                preloader.style.display = 'none';
                alert('Failed to generate image. Please try again.');
            }
        } catch (error) {
            console.error('Image generation error:', error);
            preloader.style.display = 'none';
            alert('Error generating image: ' + error.message);
        }
    }

    // Improved process for generated image with better background removal
    async function processGeneratedImage(image) {
        // ...existing processGeneratedImage function...
    }

    // Improved pose detection with better error handling for cartoon characters
    async function detectPoseAndObjects() {
        // ...existing detectPoseAndObjects function...
    }

    // Create a basic pose estimation for cartoon characters when detection fails
    function createFallbackPose(image) {
        // ...existing createFallbackPose function...
    }

    function drawPoseKeypoints(pose) {
        // ...existing drawPoseKeypoints function...
    }

    function analyzeHandObjects(pose, objects) {
        // ...existing analyzeHandObjects function...
    }

    // Helper function to check object proximity to hand
    function isObjectNearHand(handKeypoint, object, threshold = 250) {
        // ...existing isObjectNearHand function...
    }

    function drawOutline(imageSrc, callback) {
        // ...existing drawOutline function...
    }

    function create3DSplineFromOutline(imageSrc) {
        if (!imageSrc) {
            console.error("No image source provided");
            return;
        }

        const img = new Image();
        img.crossOrigin = "Anonymous";
        img.onload = function () {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");

            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);

            try {
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const pixels = imageData.data;

                // Enhanced outline detection
                function detectOutline() {
                    const width = canvas.width;
                    const height = canvas.height;
                    const boundaryPoints = [];
                    
                    // Detect edges using a simple algorithm
                    for (let y = 1; y < height - 1; y++) {
                        for (let x = 1; x < width - 1; x++) {
                            if (isBoundaryPoint(pixels, x, y, width, height)) {
                                boundaryPoints.push({ x, y });
                            }
                        }
                    }
                    
                    return boundaryPoints;
                }

                // More comprehensive boundary point detection
                function isBoundaryPoint(pixels, x, y, width, height) {
                    const idx = (y * width + x) * 4;
                    const alpha = pixels[idx + 3];
                    
                    // Skip transparent pixels
                    if (alpha < 128) return false;
                    
                    // Check neighbors
                    const hasTransparentNeighbor = (
                        (x > 0 && pixels[((y * width) + (x-1)) * 4 + 3] < 128) ||
                        (x < width - 1 && pixels[((y * width) + (x+1)) * 4 + 3] < 128) ||
                        (y > 0 && pixels[(((y-1) * width) + x) * 4 + 3] < 128) ||
                        (y < height - 1 && pixels[(((y+1) * width) + x) * 4 + 3] < 128)
                    );
                    
                    return hasTransparentNeighbor;
                }

                // Trace outline with more comprehensive path following
                function traceOutlinePath(points) {
                    if (!points || points.length === 0) {
                        console.warn("No boundary points found");
                        return [];
                    }
                    
                    // Simple implementation: just return the boundary points
                    // A more sophisticated algorithm would trace the boundary in order
                    return points;
                }

                // Ramer-Douglas-Peucker algorithm for point reduction
                function simplifyPath(points, tolerance) {
                    if (!points || points.length < 3) {
                        console.warn("Not enough points to simplify");
                        return points || [];
                    }
                    
                    // Simple implementation: just sample points
                    const simplified = [];
                    const step = Math.max(1, Math.floor(points.length / 100)); // Take ~100 points
                    
                    for (let i = 0; i < points.length; i += step) {
                        simplified.push(points[i]);
                    }
                    
                    return simplified;
                }

                // Main outline detection
                const boundaryPoints = detectOutline();
                
                if (!boundaryPoints || boundaryPoints.length === 0) {
                    console.error("Failed to detect outline points");
                    return;
                }
                
                const tracedPath = traceOutlinePath(boundaryPoints);
                if (!tracedPath || tracedPath.length === 0) {
                    console.error("Failed to trace outline path");
                    return;
                }
                
                const simplifiedPoints = simplifyPath(tracedPath, 10);
                if (!simplifiedPoints || simplifiedPoints.length === 0) {
                    console.error("Failed to simplify points");
                    return;
                }
                
                console.log(`Found ${simplifiedPoints.length} outline points`);
                
                // 3D Visualization of Simplified Points
                create3DSimplifiedOutline(simplifiedPoints);
            } catch (error) {
                console.error("Error processing image:", error);
                preloader.style.display = 'none';
            }
        };
        
        img.onerror = function(error) {
            console.error("Failed to load image:", error);
            preloader.style.display = 'none';
        };
        
        img.src = imageSrc;
    }

    function create3DSimplifiedOutline(points) {
        if (!points || !Array.isArray(points) || points.length < 3) {
            console.error("Invalid points array for 3D outline:", points);
            preloader.style.display = 'none';
            return;
        }

        // Clear previous 3D scene
        const containerEl = document.getElementById('3dSplineContainer');
        if (!containerEl) {
            console.error("Container element '3dSplineContainer' not found");
            preloader.style.display = 'none';
            return;
        }
        
        containerEl.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.id = 'splineCanvas';
        containerEl.appendChild(canvas);

        const showTextureToggle = document.getElementById('showTextureToggle');
        const showWireframeToggle = document.getElementById('showWireframeToggle');
        const showOutlineToggle = document.getElementById('showOutlineToggle');
        const showBonesToggle = document.getElementById('showBonesToggle');
        const showAxesToggle = document.getElementById('showAxesToggle');

        if (!showTextureToggle || !showWireframeToggle || !showOutlineToggle || 
            !showBonesToggle || !showAxesToggle) {
            console.warn("Some toggle controls are missing");
        }

        try {
            // Enhanced 3D representation maintaining 2D planar characteristics
            const scene = new THREE.Scene();
            currentScene = scene;
            scene.background = new THREE.Color(0xf0f0f0);  // Light gray background
            const camera = new THREE.PerspectiveCamera(75, containerEl.clientWidth / 400, 0.1, 1000);
            const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
            renderer.setSize(containerEl.clientWidth, 400);

            // Calculate bounds of points to center the geometry
            const xCoords = points.map(p => p.x);
            const yCoords = points.map(p => p.y);
            
            if (xCoords.length === 0 || yCoords.length === 0) {
                console.error("Invalid point coordinates");
                preloader.style.display = 'none';
                return;
            }
            
            const minX = Math.min(...xCoords);
            const maxX = Math.max(...xCoords);
            const minY = Math.min(...yCoords);
            const maxY = Math.max(...yCoords);
            
            const centerX = (minX + maxX) / 2;
            const centerY = (minY + maxY) / 2;
            const width = maxX - minX || 1; // Prevent division by zero
            const height = maxY - minY || 1;

            // Convert 2D points to 3D, maintaining planar characteristics
            const vec3Points = points.map(p => {
                return new THREE.Vector3(
                    -((p.x - centerX) / (width / 10)),     // Scale x 
                    (p.y - centerY) / (height / 10),       // Scale y
                    0                            
                ).applyAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);  // Rotate 180 degrees
            });

            // Create line geometry for outline
            const lineMaterial = new THREE.LineBasicMaterial({ 
                color: 0x000000,  // Black lines
                linewidth: 3
            });
            const lineGeometry = new THREE.BufferGeometry().setFromPoints(vec3Points);
            const line = new THREE.Line(lineGeometry, lineMaterial);
            scene.add(line);

            // Create shape for the polygon
            const shape = new THREE.Shape(vec3Points);
            let shapeGeometry;
            
            try {
                shapeGeometry = new THREE.ShapeGeometry(shape);
            } catch (error) {
                console.error("Failed to create shape geometry:", error);
                // Create a fallback geometry
                shapeGeometry = new THREE.PlaneGeometry(5, 5);
            }

            // Create materials
            let textureMaterial = new THREE.MeshBasicMaterial({ 
                color: 0xaaaaaa,
                side: THREE.DoubleSide
            });
            
            let wireframeMaterial = new THREE.MeshBasicMaterial({ 
                wireframe: true,
                color: 0x000000
            });

            // Create mesh with geometry and material
            const polygonMesh = new THREE.Mesh(shapeGeometry, textureMaterial);
            characterMesh = polygonMesh; // Store reference for physics
            scene.add(polygonMesh);

            // Texture loading with comprehensive error handling
            if (originalImage && originalImage.src) {
                const loader = new THREE.TextureLoader();
                loader.setCrossOrigin('Anonymous');
                
                loader.load(
                    originalImage.src, 
                    (texture) => {
                        try {
                            // Create material with texture
                            textureMaterial = new THREE.MeshBasicMaterial({ 
                                map: texture,
                                side: THREE.DoubleSide,
                                transparent: true,
                                opacity: 1.0
                            });
                            
                            // Apply texture to mesh
                            if (polygonMesh) {
                                polygonMesh.material = textureMaterial;
                            }
                        } catch (error) {
                            console.error('Texture processing error:', error);
                        }
                    }, 
                    undefined, 
                    (error) => {
                        console.error('Texture loading error:', error);
                    }
                );
            }

            // Setup toggle event listeners
            if (showTextureToggle) {
                showTextureToggle.addEventListener('change', (e) => {
                    if (polygonMesh) {
                        polygonMesh.material = e.target.checked ? textureMaterial : wireframeMaterial;
                    }
                });
            }

            if (showWireframeToggle) {
                showWireframeToggle.addEventListener('change', (e) => {
                    if (polygonMesh && polygonMesh.material) {
                        polygonMesh.material.wireframe = e.target.checked;
                    }
                });
            }

            if (showOutlineToggle) {
                showOutlineToggle.addEventListener('change', (e) => {
                    if (line) {
                        line.visible = e.target.checked;
                    }
                });
            }

            // Camera and controls setup
            camera.position.z = 20; // Increased initial zoom
            camera.lookAt(scene.position);

            const controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;
            controls.dampingFactor = 0.25;
            controls.screenSpacePanning = false;
            controls.minDistance = 5;  
            controls.maxDistance = 50; 
            controls.maxPolarAngle = Math.PI;
            controls.minPolarAngle = 0;
            controls.rotateSpeed = 0.5;
            controls.zoomSpeed = 1.2;
            controls.enableZoom = true;
            controls.enableRotate = true;

            // Responsive resize
            window.addEventListener('resize', () => {
                if (containerEl && camera && renderer) {
                    const width = containerEl.clientWidth;
                    camera.aspect = width / 400;
                    camera.updateProjectionMatrix();
                    renderer.setSize(width, 400);
                }
            });

            // Create skeleton for physics interactions - wrapped in try/catch
            try {
                createSkeletonFromOutline();
            } catch (error) {
                console.error("Failed to create skeleton:", error);
            }

            try {
                setupCursorInteraction();
            } catch (error) {
                console.error("Failed to setup cursor interaction:", error);
            }

            // Animation loop with controls update
            function animate() {
                requestAnimationFrame(animate);
                
                if (controls) {
                    controls.update();
                }
                
                // Update physics if active
                if (isPhysicsActive && physicsWorld) {
                    physicsWorld.step(1/60);
                    
                    // Update positions of physics objects
                    if (physicsObjects && Array.isArray(physicsObjects)) {
                        physicsObjects.forEach(obj => {
                            if (obj && obj.body && obj.mesh) {
                                obj.mesh.position.copy(obj.body.position);
                                obj.mesh.quaternion.copy(obj.body.quaternion);
                                
                                // Check for collisions with character parts
                                try {
                                    checkCollisionsWithCharacter(obj);
                                } catch (error) {
                                    console.error("Collision check error:", error);
                                }
                            }
                        });
                    }
                }
                
                if (renderer && scene && camera) {
                    renderer.render(scene, camera);
                }
            }
            animate();

            // Add axes helper
            const axesHelper = new THREE.AxesHelper(5);
            scene.add(axesHelper);

            // Show/hide axes toggle
            if (showAxesToggle) {
                showAxesToggle.addEventListener('change', (e) => {
                    if (axesHelper) {
                        axesHelper.visible = e.target.checked;
                    }
                    // Hide/show axis labels too
                    scene.children.forEach(child => {
                        if (child && child.isSprite && child.userData && child.userData.isAxisLabel) {
                            child.visible = e.target.checked;
                        }
                    });
                });
            }

            // Add axis labels
            function createAxisLabel(text, position, color) {
                const canvas = document.createElement('canvas');
                canvas.width = 64;
                canvas.height = 64;
                const context = canvas.getContext('2d');
                context.fillStyle = color;
                context.font = '24px Arial';
                context.textAlign = 'center';
                context.textBaseline = 'middle';
                context.fillText(text, 32, 32);

                const texture = new THREE.CanvasTexture(canvas);
                const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
                const sprite = new THREE.Sprite(spriteMaterial);
                sprite.position.copy(position);
                sprite.scale.set(1, 1, 1);
                sprite.userData.isAxisLabel = true; // Add this flag
                scene.add(sprite);
            }

            createAxisLabel('X', new THREE.Vector3(6, 0, 0), 'red');
            createAxisLabel('Y', new THREE.Vector3(0, 6, 0), 'green');
            createAxisLabel('Z', new THREE.Vector3(0, 0, 6), 'blue');
            
            // Hide preloader when done
            if (preloader) {
                preloader.style.display = 'none';
            }
        } catch (error) {
            console.error("Error in 3D visualization:", error);
            if (preloader) {
                preloader.style.display = 'none';
            }
        }
    }

    // Add better error handling to createSkeletonFromOutline
    function createSkeletonFromOutline() {
        if (!currentScene || !characterMesh) {
            console.error("Scene or character mesh not available");
            return;
        }
        
        try {
            // Find peripheral points (potential joint locations)
            const geometry = characterMesh.geometry;
            if (!geometry || !geometry.attributes || !geometry.attributes.position) {
                console.error("Invalid geometry in character mesh");
                return;
            }
            
            const positions = geometry.attributes.position.array;
            if (!positions || positions.length < 6) {
                console.error("Insufficient vertex data for skeleton");
                return;
            }
            
            // Create points array from mesh vertices for skeleton generation
            const points = [];
            for (let i = 0; i < positions.length; i += 3) {
                points.push({
                    x: positions[i],
                    y: positions[i + 1]
                });
            }

            const centerPoint = {
                x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
                y: points.reduce((sum, p) => sum + p.y, 0) / points.length
            };

            // Calculate all points with their distances from center and angles
            const allPoints = points.map(p => ({
                ...p,
                distanceFromCenter: Math.sqrt(
                    Math.pow(p.x - centerPoint.x, 2) + 
                    Math.pow(p.y - centerPoint.y, 2)
                ),
                angle: Math.atan2(p.y - centerPoint.y, p.x - centerPoint.x)
            }));

            // Sort all points by distance from center (descending)
            const sortedPoints = allPoints.sort((a, b) => b.distanceFromCenter - a.distanceFromCenter);

            // Array to store selected bones
            const bonesData = [];
            const usedAngles = new Set();

            // Helper function to check if an angle is too close to existing bones
            function isAngleTooClose(angle) {
                const threshold = Math.PI / 9; // 20 degrees
                return Array.from(usedAngles).some(usedAngle => 
                    Math.abs(angle - usedAngle) < threshold ||
                    Math.abs(angle - usedAngle + 2 * Math.PI) < threshold ||
                    Math.abs(angle - usedAngle - 2 * Math.PI) < threshold
                );
            }

            // Find largest protrusion first
            if (sortedPoints.length > 0) {
                const largestProtrusion = sortedPoints[0];
                bonesData.push({ point: largestProtrusion, type: 'primary' });
                usedAngles.add(largestProtrusion.angle);
            }

            // Process remaining points in order of distance from center
            for (let i = 1; i < sortedPoints.length; i++) {
                const point = sortedPoints[i];
                if (bonesData.length >= 12) break; // Maximum 12 bones

                if (!isAngleTooClose(point.angle)) {
                    // Determine bone type based on angle and position
                    let type = 'additional';
                    if (point.angle > -Math.PI/6 && point.angle < Math.PI/6) {
                        type = 'head';
                    } else if (point.angle > -Math.PI/2 && point.angle < -Math.PI/6) {
                        type = 'leftArm';
                    } else if (point.angle > Math.PI/6 && point.angle < Math.PI/2) {
                        type = 'rightArm';
                    } else if (point.angle < -Math.PI/2) {
                        type = 'leftLeg';
                    } else if (point.angle > Math.PI/2) {
                        type = 'rightLeg';
                    }

                    bonesData.push({ point, type });
                    usedAngles.add(point.angle);
                }
            }

            // Create skeleton group
            const skeletonGroup = new THREE.Group();
            scene.add(skeletonGroup);
            
            // Reset global arrays to prevent issues
            characterBones = [];

            // Create bones with materials based on type
            bonesData.forEach(({ point, type }) => {
                const boneMaterial = new THREE.LineBasicMaterial({ 
                    color: getBoneColor(type),
                    linewidth: 5 
                });

                const boneGeometry = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(
                        point.x - centerPoint.x,
                        point.y - centerPoint.y,
                        0
                    )
                ]);

                const bone = new THREE.Line(boneGeometry, boneMaterial);
                bone.userData.type = type;
                bone.userData.originalPositions = Array.from(boneGeometry.attributes.position.array);
                
                skeletonGroup.add(bone);
                
                // Create bone tracking data
                const characterBone = {
                    bone: bone,
                    type: type,
                    colliders: []
                };
                
                characterBones.push(characterBone);

                // Create a collision sphere at the bone end
                const positions = bone.geometry.attributes.position.array;
                const endPoint = new THREE.Vector3(positions[3], positions[4], positions[5]);
                
                // Visualize the collider
                const colliderGeometry = new THREE.SphereGeometry(0.5, 16, 16);
                const colliderMaterial = new THREE.MeshBasicMaterial({ 
                    color: 0xff0000,
                    transparent: true,
                    opacity: 0.3,
                    wireframe: true
                });
                const colliderMesh = new THREE.Mesh(colliderGeometry, colliderMaterial);
                colliderMesh.position.copy(endPoint);
                characterBone.colliders.push(colliderMesh);
                scene.add(colliderMesh);
            });

            // Show/hide bones toggle
            const showBonesToggle = document.getElementById('showBonesToggle');
            if (showBonesToggle) {
                showBonesToggle.addEventListener('change', (e) => {
                    if (skeletonGroup) {
                        skeletonGroup.visible = e.target.checked;
                    }
                    if (characterBones && Array.isArray(characterBones)) {
                        characterBones.forEach(bone => {
                            if (bone && bone.colliders) {
                                bone.colliders.forEach(collider => {
                                    if (collider) collider.visible = e.target.checked;
                                });
                            }
                        });
                    }
                });
            }
        } catch (error) {
            console.error("Error in createSkeletonFromOutline:", error);
        }
    }

    function getBoneColor(type) {
        const colors = {
            primary: 0xFF0000,    // Red for the largest protrusion
            head: 0x00FF00,       // Green
            leftArm: 0x0000FF,    // Blue
            rightArm: 0xFFFF00,   // Yellow
            leftLeg: 0xFF00FF,    // Magenta
            rightLeg: 0x00FFFF,   // Cyan
            additional: 0x808080  // Gray
        };
        return colors[type] || colors.additional;
    }

    function setupCursorInteraction() {
        if (!currentScene || !characterMesh) {
            console.error("Scene or character mesh not available for cursor interaction");
            return;
        }
        
        try {
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            const activeBones = new Map(); // Track which bones are currently active
            const originalPositions = new Map(); // Store original vertex positions

            // Store initial mesh state if available
            if (characterMesh && characterMesh.geometry && 
                characterMesh.geometry.attributes && 
                characterMesh.geometry.attributes.position) {
                    
                const positions = characterMesh.geometry.attributes.position.array;
                originalPositions.set('mesh', Array.from(positions));
            }

            // Store initial bone positions
            if (characterBones && Array.isArray(characterBones)) {
                characterBones.forEach(characterBone => {
                    if (characterBone && characterBone.bone) {
                        const bone = characterBone.bone;
                        const positions = bone.geometry.attributes.position.array;
                        
                        if (positions && positions.length >= 6) {
                            originalPositions.set(bone.uuid, {
                                start: new THREE.Vector2(
                                    positions[0],
                                    positions[1]
                                ),
                                end: new THREE.Vector2(
                                    positions[3],
                                    positions[4]
                                )
                            });
                        }
                    }
                });
            }

            // Rest of setupCursorInteraction remains the same
            // ...with additional null checks where appropriate
        } catch (error) {
            console.error("Error in setupCursorInteraction:", error);
        }
    }

    // Also improve error handling in checkCollisionsWithCharacter
    function checkCollisionsWithCharacter(physicsObj) {
        if (!physicsObj || !physicsObj.body || !physicsObj.mesh) {
            return;
        }
        
        if (!characterBones || !Array.isArray(characterBones) || characterBones.length === 0) {
            return;
        }
        
        try {
            // Only check periodically to avoid too many animations
            const now = Date.now();
            if (now - (physicsObj.lastCollisionTime || 0) < 500) return; // 500ms cooldown
            
            const objPosition = new THREE.Vector3(
                physicsObj.body.position.x,
                physicsObj.body.position.y,
                physicsObj.body.position.z
            );
            
            // Get bounding radius of physics object
            let objRadius = 0.5; // Default
            if (physicsObj.type === 'ball' && physicsObj.body.shapes && physicsObj.body.shapes[0]) {
                objRadius = physicsObj.body.shapes[0].radius || 0.5;
            } else if (physicsObj.type === 'cube' && physicsObj.body.shapes && physicsObj.body.shapes[0]) {
                // For a cube, use half the diagonal as a rough estimate
                const halfExtents = physicsObj.body.shapes[0].halfExtents;
                if (halfExtents) {
                    objRadius = Math.sqrt(
                        halfExtents.x * halfExtents.x + 
                        halfExtents.y * halfExtents.y + 
                        halfExtents.z * halfExtents.z
                    );
                }
            }
            
            // Check collision with each character bone
            for (const characterBone of characterBones) {
                if (!characterBone || !characterBone.colliders) continue;
                
                for (const collider of characterBone.colliders) {
                    if (!collider || !collider.position) continue;
                    
                    const distance = objPosition.distanceTo(collider.position);
                    
                    // Simple sphere-sphere collision check
                    if (distance < (objRadius + 0.5)) { // 0.5 is collider radius
                        physicsObj.lastCollisionTime = now;
                        
                        // Create collision response
                        try {
                            animateCollision(characterBone, physicsObj);
                        } catch (error) {
                            console.error("Error in collision animation:", error);
                        }
                        break; // Only handle one collision at a time
                    }
                }
            }
        } catch (error) {
            console.error("Error checking collisions:", error);
        }
    }

    detectBtn.addEventListener('click', detectPoseAndObjects);
    drawOutlineBtn.addEventListener('click', () => {
        if (!originalImage) {
            alert('Please upload an image or wait for the default image to load');
            return;
        }
        drawOutline(originalImage.src);
    });
    create3DSplineBtn.addEventListener('click', () => {
        if (!originalImage) {
            alert('Please upload an image or wait for the default image to load');
            return;
        }
        create3DSplineFromOutline(originalImage.src);
    });

    // Add LLM image generation event listener
    generateWithLLMBtn.addEventListener('click', generateImageWithLLM);

    const simplifyOutlineBtn = document.createElement('button');
    simplifyOutlineBtn.id = 'simplifyOutlineBtn';
    simplifyOutlineBtn.textContent = 'Simplify Outline';
    simplifyOutlineBtn.addEventListener('click', () => {
        if (!originalImage) {
            alert('Please upload an image or wait for the default image to load');
            return;
        }
        simplifyOutline(originalImage.src);
    });

    document.querySelector('.upload-section').appendChild(simplifyOutlineBtn);
    
    // Physics playground controls
    startPhysicsBtn.addEventListener('click', () => {
        if (!isPhysicsActive) {
            // Start physics simulation
            isPhysicsActive = true;
            physicsSettings.classList.add('active');
            startPhysicsBtn.textContent = 'Stop Physics Playground';
            
            initPhysicsWorld();
            
            // Add some initial objects
            for (let i = 0; i < 5; i++) {
                if (Math.random() > 0.5) {
                    addPhysicsBall();
                } else {
                    addPhysicsCube();
                }
            }
        } else {
            // Stop physics simulation
            isPhysicsActive = false;
            physicsSettings.classList.remove('active');
            startPhysicsBtn.textContent = 'Start Physics Playground';
            
            resetPhysicsObjects();
        }
    });
    
    // Physics controls
    gravitySlider.addEventListener('input', () => {
        if (physicsWorld) {
            physicsWorld.gravity.set(0, -gravitySlider.value, 0);
        }
    });
    
    bounceSlider.addEventListener('input', () => {
        if (physicsWorld) {
            // Update all object materials with new restitution
            physicsWorld.bodies.forEach(body => {
                if (body.material) {
                    body.material.restitution = parseFloat(bounceSlider.value);
                }
            });
        }
    });
    
    addBallBtn.addEventListener('click', addPhysicsBall);
    addCubeBtn.addEventListener('click', addPhysicsCube);
    resetObjectsBtn.addEventListener('click', resetPhysicsObjects);
    
    // Animation preset selection
    animationPresets.forEach(preset => {
        preset.addEventListener('click', () => {
            // Remove active class from all
            animationPresets.forEach(p => p.classList.remove('active'));
            
            // Add active class to selected
            preset.classList.add('active');
            
            // Set the animation preset
            animationPreset = preset.dataset.type;
        });
    });
    
    // Activate first animation preset by default
    animationPresets[0].classList.add('active');
});