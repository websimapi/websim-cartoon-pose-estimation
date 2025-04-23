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
        const img = new Image();
        img.src = imageSrc;
        img.crossOrigin = "Anonymous";
        img.onload = function () {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");

            canvas.width = img.width;
            canvas.height = img.height;
            ctx.drawImage(img, 0, 0);

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const pixels = imageData.data;

            // Enhanced outline detection
            function detectOutline() {
                // ...existing detectOutline function...
            }

            // More comprehensive boundary point detection
            function isBoundaryPoint(pixels, x, y, width, height) {
                // ...existing isBoundaryPoint function...
            }

            // Trace outline with more comprehensive path following
            function traceOutlinePath(points) {
                // ...existing traceOutlinePath function...
            }

            // Ramer-Douglas-Peucker algorithm for point reduction
            function simplifyPath(points, tolerance) {
                // ...existing simplifyPath function...
            }

            // Calculate perpendicular distance from a point to a line
            function perpendicularDistance(point, lineStart, lineEnd) {
                // ...existing perpendicularDistance function...
            }

            // Main outline detection
            const boundaryPoints = detectOutline();
            const tracedPath = traceOutlinePath(boundaryPoints);
            const simplifiedPoints = simplifyPath(tracedPath, 10);  // Increased tolerance

            // 3D Visualization of Simplified Points
            create3DSimplifiedOutline(simplifiedPoints);
        };
    }

    function create3DSimplifiedOutline(points) {
        // Clear previous 3D scene
        const containerEl = document.getElementById('3dSplineContainer');
        containerEl.innerHTML = '';
        const canvas = document.createElement('canvas');
        canvas.id = 'splineCanvas';
        containerEl.appendChild(canvas);

        const showTextureToggle = document.getElementById('showTextureToggle');
        const showWireframeToggle = document.getElementById('showWireframeToggle');
        const showOutlineToggle = document.getElementById('showOutlineToggle');
        const showBonesToggle = document.getElementById('showBonesToggle');
        const showAxesToggle = document.getElementById('showAxesToggle');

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
        const centerX = (Math.min(...xCoords) + Math.max(...xCoords)) / 2;
        const centerY = (Math.min(...yCoords) + Math.max(...yCoords)) / 2;
        const width = Math.max(...xCoords) - Math.min(...xCoords);
        const height = Math.max(...yCoords) - Math.min(...yCoords);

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

        // Create polygon fill using THREE.ShapeGeometry 
        const shape = new THREE.Shape(vec3Points);
        const shapeGeometry = new THREE.ShapeGeometry(shape);

        // Create materials for polygon fill
        let polygonMesh;
        let textureMaterial;
        let wireframeMaterial;

        // Texture loading with comprehensive error handling
        const loader = new THREE.TextureLoader();
        loader.load(
            originalImage.src, 
            (texture) => {
                try {
                    // ... existing texture processing code...

                    // Create materials
                    textureMaterial = new THREE.MeshBasicMaterial({ 
                        map: texture,
                        side: THREE.DoubleSide,
                        transparent: true,
                        opacity: 1.0
                    });

                    wireframeMaterial = new THREE.MeshBasicMaterial({ 
                        wireframe: true,
                        color: 0x000000
                    });

                    // Create mesh with custom geometry and material
                    polygonMesh = new THREE.Mesh(shapeGeometry, textureMaterial);
                    characterMesh = polygonMesh; // Store reference for physics
                    scene.add(polygonMesh);

                    // Setup toggle event listeners
                    showTextureToggle.addEventListener('change', (e) => {
                        if (polygonMesh) {
                            polygonMesh.material = e.target.checked ? textureMaterial : wireframeMaterial;
                        }
                    });

                    showWireframeToggle.addEventListener('change', (e) => {
                        if (polygonMesh) {
                            polygonMesh.material.wireframe = e.target.checked;
                        }
                    });

                    showOutlineToggle.addEventListener('change', (e) => {
                        if (line) {
                            line.visible = e.target.checked;
                        }
                    });

                    // Create skeleton for physics interactions
                    createSkeletonFromOutline();
                    setupCursorInteraction();

                } catch (error) {
                    console.error('Texture processing error:', error);
                }
            }, 
            undefined, 
            (error) => {
                console.error('Texture loading error:', error);
            }
        );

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
            const width = containerEl.clientWidth;
            camera.aspect = width / 400;
            camera.updateProjectionMatrix();
            renderer.setSize(width, 400);
        });

        // Animation loop with controls update
        function animate() {
            requestAnimationFrame(animate);
            controls.update();
            
            // Update physics if active
            if (isPhysicsActive && physicsWorld) {
                physicsWorld.step(1/60);
                
                // Update positions of physics objects
                physicsObjects.forEach(obj => {
                    if (obj.body && obj.mesh) {
                        obj.mesh.position.copy(obj.body.position);
                        obj.mesh.quaternion.copy(obj.body.quaternion);
                        
                        // Check for collisions with character parts
                        checkCollisionsWithCharacter(obj);
                    }
                });
            }
            
            renderer.render(scene, camera);
        }
        animate();

        let skeletonGroup, bones = [];
        let originalPositions = [];

        function createSkeletonFromOutline() {
            // Find peripheral points (potential joint locations)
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
            skeletonGroup = new THREE.Group();
            scene.add(skeletonGroup);

            // Create bones with materials based on type
            bonesData.forEach(({ point, type }) => {
                const boneMaterial = new THREE.LineBasicMaterial({ 
                    color: getBoneColor(type),
                    linewidth: 5 
                });

                const boneGeometry = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(
                        -((point.x - centerPoint.x) / (width / 10)),
                        (point.y - centerPoint.y) / (height / 10)),
                        0
                ]);

                const bone = new THREE.Line(boneGeometry, boneMaterial);
                bone.userData.type = type;
                bone.userData.originalPosition = boneGeometry.attributes.position.array.slice();
                bones.push(bone);
                characterBones.push({
                    bone: bone,
                    type: type,
                    colliders: []
                });
                skeletonGroup.add(bone);
            });

            // Create collision bodies for bones
            characterBones.forEach(characterBone => {
                const bone = characterBone.bone;
                const positions = bone.geometry.attributes.position.array;
                
                // Create a collision sphere at the bone end
                const endPoint = new THREE.Vector3(positions[3], positions[4], positions[5]);
                
                // Visualize the collider (only for debugging)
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
            showBonesToggle.addEventListener('change', (e) => {
                skeletonGroup.visible = e.target.checked;
                characterBones.forEach(bone => {
                    bone.colliders.forEach(collider => {
                        collider.visible = e.target.checked;
                    });
                });
            });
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
            const raycaster = new THREE.Raycaster();
            const mouse = new THREE.Vector2();
            const activeBones = new Map(); // Track which bones are currently active
            const originalPositions = new Map(); // Store original vertex positions

            // Store initial mesh state
            if (characterMesh) {
                const positions = characterMesh.geometry.attributes.position.array;
                originalPositions.set('mesh', Array.from(positions));
            }

            // Store initial bone positions
            bones.forEach(bone => {
                originalPositions.set(bone.uuid, {
                    start: new THREE.Vector2(
                        bone.geometry.attributes.position.array[0],
                        bone.geometry.attributes.position.array[1]
                    ),
                    end: new THREE.Vector2(
                        bone.geometry.attributes.position.array[3],
                        bone.geometry.attributes.position.array[4]
                    )
                });
            });

            renderer.domElement.addEventListener('mousemove', (event) => {
                if (!skeletonGroup || !characterMesh) return;

                const rect = renderer.domElement.getBoundingClientRect();
                mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

                // Convert mouse to world coordinates (ignore Z)
                raycaster.setFromCamera(mouse, camera);
                const mouseWorld = new THREE.Vector2(
                    raycaster.ray.direction.x,
                    raycaster.ray.direction.y
                ).normalize();

                bones.forEach(bone => {
                    const originalPosition = originalPositions.get(bone.uuid);
                    const boneDirection = new THREE.Vector2(
                        originalPosition.end.x - originalPosition.start.x,
                        originalPosition.end.y - originalPosition.start.y
                    ).normalize();

                    // Calculate angle between bone and mouse direction
                    const angle = Math.abs(Math.atan2(
                        boneDirection.cross(mouseWorld),
                        boneDirection.dot(mouseWorld)
                    ));

                    // Check if mouse is within 45 degrees of bone direction
                    if (angle <= Math.PI / 4) { // 45 degrees
                        if (!activeBones.has(bone.uuid)) {
                            activeBones.set(bone.uuid, true);
                            deformBoneAndMesh(bone, mouseWorld, true);
                        }
                    } else {
                        if (activeBones.has(bone.uuid)) {
                            activeBones.delete(bone.uuid);
                            resetBoneAndMesh(bone);
                        }
                    }
                });
            });

            // Reset all on mouse leave
            renderer.domElement.addEventListener('mouseleave', () => {
                activeBones.forEach((_, boneId) => {
                    const bone = bones.find(b => b.uuid === boneId);
                    if (bone) {
                        resetBoneAndMesh(bone);
                    }
                });
                activeBones.clear();
            });

            function deformBoneAndMesh(bone, mouseDirection, animate = false) {
                // Only execute if the element is not already being animated
                if (bone.userData.isAnimating) return;
                
                const originalPosition = originalPositions.get(bone.uuid);
                const deformAmount = 1.6; // Increased deformation (0.8 * 2)

                // Calculate new end position for bone
                const newEndX = originalPosition.end.x + mouseDirection.x * deformAmount;
                const newEndY = originalPosition.end.y + mouseDirection.y * deformAmount;

                // Deform bone
                if (animate) {
                    gsap.to(bone.geometry.attributes.position.array, {
                        3: newEndX,
                        4: newEndY,
                        duration: 0.3,
                        ease: "power2.out",
                        onUpdate: () => {
                            bone.geometry.attributes.position.needsUpdate = true;
                        }
                    });
                } else {
                    bone.geometry.attributes.position.array[3] = newEndX;
                    bone.geometry.attributes.position.array[4] = newEndY;
                    bone.geometry.attributes.position.needsUpdate = true;
                }

                // Deform mesh vertices near bone with increased influence
                const meshPositions = characterMesh.geometry.attributes.position.array;
                const originalMeshPositions = originalPositions.get('mesh');
                const boneOrigin = new THREE.Vector2(originalPosition.start.x, originalPosition.start.y);
                const boneEnd = new THREE.Vector2(originalPosition.end.x, originalPosition.end.y);
                const influenceRadius = 2.0;

                for (let i = 0; i < meshPositions.length; i += 3) {
                    const vertexVector = new THREE.Vector2(
                        originalMeshPositions[i],
                        originalMeshPositions[i + 1]
                    );

                    const distance = distanceToLine(vertexVector, boneOrigin, boneEnd);

                    if (distance < influenceRadius) {
                        const influence = 1 - (distance / influenceRadius);
                        if (animate) {
                            gsap.to(meshPositions, {
                                [i]: originalMeshPositions[i] + mouseDirection.x * deformAmount * influence,
                                [i + 1]: originalMeshPositions[i + 1] + mouseDirection.y * deformAmount * influence,
                                duration: 0.3,
                                ease: "power2.out",
                                onUpdate: () => {
                                    characterMesh.geometry.attributes.position.needsUpdate = true;
                                }
                            });
                        } else {
                            meshPositions[i] = originalMeshPositions[i] + mouseDirection.x * deformAmount * influence;
                            meshPositions[i + 1] = originalMeshPositions[i + 1] + mouseDirection.y * deformAmount * influence;
                        }
                    }
                }
                characterMesh.geometry.attributes.position.needsUpdate = true;
                
                // Update colliders position
                updateBoneColliders(bone);
            }

            function resetBoneAndMesh(bone) {
                // Don't reset if element should stay in the deformed position
                bone.userData.isAnimating = false;
            }
            
            function updateBoneColliders(bone) {
                // Find the bone in characterBones
                const characterBone = characterBones.find(cb => cb.bone.uuid === bone.uuid);
                if (characterBone && characterBone.colliders.length > 0) {
                    const positions = bone.geometry.attributes.position.array;
                    const endPoint = new THREE.Vector3(positions[3], positions[4], positions[5]);
                    characterBone.colliders.forEach(collider => {
                        collider.position.copy(endPoint);
                    });
                }
            }

            function distanceToLine(point, lineStart, lineEnd) {
                const lineVector = lineEnd.clone().sub(lineStart);
                const pointVector = point.clone().sub(lineStart);
                const lineLengthSq = lineVector.lengthSq();
                
                if (lineLengthSq === 0) return pointVector.length();
                
                const t = Math.max(0, Math.min(1, pointVector.dot(lineVector) / lineLengthSq));
                const projection = lineStart.clone().add(lineVector.multiplyScalar(t));
                
                return point.distanceTo(projection);
            }
        }

        // Add axes helper
        const axesHelper = new THREE.AxesHelper(5);
        scene.add(axesHelper);

        // Show/hide axes toggle
        showAxesToggle.addEventListener('change', (e) => {
            axesHelper.visible = e.target.checked;
            // Hide/show axis labels too
            scene.children.forEach(child => {
                if (child.isSprite && child.userData.isAxisLabel) {
                    child.visible = e.target.checked;
                }
            });
        });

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
    }

    function simplifyOutline(imageSrc) {
        // ...existing simplifyOutline function...
    }

    // Initialize Physics World
    function initPhysicsWorld() {
        // Create a physics world
        physicsWorld = new CANNON.World();
        physicsWorld.gravity.set(0, -gravitySlider.value, 0); // Y-down gravity
        physicsWorld.broadphase = new CANNON.NaiveBroadphase();
        
        // Create a ground plane
        const groundShape = new CANNON.Plane();
        const groundBody = new CANNON.Body({ 
            mass: 0, // static
            material: new CANNON.Material({
                friction: 0.3,
                restitution: parseFloat(bounceSlider.value) // Bounce from slider
            })
        });
        groundBody.addShape(groundShape);
        groundBody.quaternion.setFromAxisAngle(
            new CANNON.Vec3(1, 0, 0), // X-axis
            -Math.PI / 2 // Rotate 90 degrees
        );
        groundBody.position.set(0, -5, 0); // Position below character
        physicsWorld.addBody(groundBody);
        
        // Create a corresponding visual ground plane
        const groundGeometry = new THREE.PlaneGeometry(30, 30);
        const groundMaterial = new THREE.MeshBasicMaterial({ 
            color: 0xcccccc,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.5
        });
        const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
        groundMesh.rotation.x = Math.PI / 2;
        groundMesh.position.copy(groundBody.position);
        currentScene.add(groundMesh);
        
        // Create walls to keep objects visible
        createWall(-15, 0, 0, Math.PI/2, 0, 0); // Left wall
        createWall(15, 0, 0, Math.PI/2, 0, 0);  // Right wall
        createWall(0, 0, -10, 0, 0, 0);         // Back wall
        createWall(0, 0, 10, Math.PI, 0, 0);    // Front wall
    }
    
    function createWall(x, y, z, rotX, rotY, rotZ) {
        // Physics body
        const wallShape = new CANNON.Plane();
        const wallBody = new CANNON.Body({ 
            mass: 0, 
            material: new CANNON.Material({
                friction: 0.1,
                restitution: 0.5
            })
        });
        wallBody.addShape(wallShape);
        
        // Set rotation
        const quaternion = new CANNON.Quaternion();
        quaternion.setFromEuler(rotX, rotY, rotZ);
        wallBody.quaternion.copy(quaternion);
        
        wallBody.position.set(x, y, z);
        physicsWorld.addBody(wallBody);
        
        // Visual representation (semi-transparent)
        const wallGeometry = new THREE.PlaneGeometry(30, 10);
        const wallMaterial = new THREE.MeshBasicMaterial({ 
            color: 0xaaaaaa,
            transparent: true,
            opacity: 0.2,
            side: THREE.DoubleSide
        });
        const wallMesh = new THREE.Mesh(wallGeometry, wallMaterial);
        
        // Match physics rotation
        wallMesh.rotation.set(rotX, rotY, rotZ);
        wallMesh.position.set(x, y, z);
        currentScene.add(wallMesh);
    }
    
    // Add a physics ball object
    function addPhysicsBall() {
        if (!currentScene || !physicsWorld) return;
        
        // Random position above the scene
        const x = (Math.random() - 0.5) * 10;
        const y = 10 + Math.random() * 5;
        const z = (Math.random() - 0.5) * 5;
        
        // Random size and color
        const radius = 0.5 + Math.random() * 0.5;
        const color = new THREE.Color(Math.random(), Math.random(), Math.random());
        
        // Create physics body
        const shape = new CANNON.Sphere(radius);
        const body = new CANNON.Body({
            mass: 1,
            position: new CANNON.Vec3(x, y, z),
            shape: shape,
            material: new CANNON.Material({
                friction: 0.3,
                restitution: parseFloat(bounceSlider.value) // Varied bounciness
            })
        });
        
        // Add velocity for more dynamic behavior
        body.velocity.set(
            (Math.random() - 0.5) * 5,
            -2 - Math.random() * 3,
            (Math.random() - 0.5) * 5
        );
        
        physicsWorld.addBody(body);
        
        // Create visual representation
        const geometry = new THREE.SphereGeometry(radius, 16, 16);
        const material = new THREE.MeshBasicMaterial({ color: color });
        const mesh = new THREE.Mesh(geometry, material);
        
        currentScene.add(mesh);
        
        // Store the object
        const physicsBall = {
            body: body,
            mesh: mesh,
            type: 'ball',
            lastCollisionTime: 0
        };
        
        physicsObjects.push(physicsBall);
        
        return physicsBall;
    }
    
    // Add a physics cube object
    function addPhysicsCube() {
        if (!currentScene || !physicsWorld) return;
        
        // Random position above the scene
        const x = (Math.random() - 0.5) * 10;
        const y = 10 + Math.random() * 5;
        const z = (Math.random() - 0.5) * 5;
        
        // Random size and color
        const size = 0.7 + Math.random() * 0.7;
        const color = new THREE.Color(Math.random(), Math.random(), Math.random());
        
        // Create physics body
        const shape = new CANNON.Box(new CANNON.Vec3(size/2, size/2, size/2));
        const body = new CANNON.Body({
            mass: 1.5, // A bit heavier than balls
            position: new CANNON.Vec3(x, y, z),
            shape: shape,
            material: new CANNON.Material({
                friction: 0.5,
                restitution: 0.3 + Math.random() * 0.4 // Less bouncy than balls
            })
        });
        
        // Add velocity and initial rotation
        body.velocity.set(
            (Math.random() - 0.5) * 5,
            -1 - Math.random() * 2,
            (Math.random() - 0.5) * 5
        );
        
        body.angularVelocity.set(
            (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 2,
            (Math.random() - 0.5) * 2
        );
        
        physicsWorld.addBody(body);
        
        // Create visual representation
        const geometry = new THREE.BoxGeometry(size, size, size);
        const material = new THREE.MeshBasicMaterial({ color: color });
        const mesh = new THREE.Mesh(geometry, material);
        
        currentScene.add(mesh);
        
        // Store the object
        const physicsCube = {
            body: body,
            mesh: mesh,
            type: 'cube',
            lastCollisionTime: 0
        };
        
        physicsObjects.push(physicsCube);
        
        return physicsCube;
    }
    
    // Reset all physics objects
    function resetPhysicsObjects() {
        if (!currentScene || !physicsWorld) return;
        
        // Remove all objects from the scene and physics world
        physicsObjects.forEach(obj => {
            if (obj.mesh) currentScene.remove(obj.mesh);
            if (obj.body) physicsWorld.removeBody(obj.body);
        });
        
        physicsObjects = [];
    }
    
    // Check collisions between physics objects and character parts
    function checkCollisionsWithCharacter(physicsObj) {
        if (!characterBones.length || !characterMesh) return;
        
        // Only check periodically to avoid too many animations
        const now = Date.now();
        if (now - physicsObj.lastCollisionTime < 500) return; // 500ms cooldown
        
        const objPosition = new THREE.Vector3(
            physicsObj.body.position.x,
            physicsObj.body.position.y,
            physicsObj.body.position.z
        );
        
        // Get bounding radius of physics object
        let objRadius = 0.5; // Default
        if (physicsObj.type === 'ball') {
            objRadius = physicsObj.body.shapes[0].radius;
        } else if (physicsObj.type === 'cube') {
            // For a cube, use half the diagonal as a rough estimate
            const halfExtents = physicsObj.body.shapes[0].halfExtents;
            objRadius = Math.sqrt(
                halfExtents.x * halfExtents.x + 
                halfExtents.y * halfExtents.y + 
                halfExtents.z * halfExtents.z
            );
        }
        
        // Check collision with each character bone
        for (const characterBone of characterBones) {
            for (const collider of characterBone.colliders) {
                const distance = objPosition.distanceTo(collider.position);
                
                // Simple sphere-sphere collision check
                if (distance < (objRadius + 0.5)) { // 0.5 is collider radius
                    physicsObj.lastCollisionTime = now;
                    
                    // Create collision response
                    animateCollision(characterBone, physicsObj);
                    break; // Only handle one collision at a time
                }
            }
        }
    }
    
    // Animate character part when collision occurs
    function animateCollision(characterBone, physicsObj) {
        const bone = characterBone.bone;
        const boneType = characterBone.type;
        
        // Don't animate if already animating
        if (bone.userData.isAnimating) return;
        bone.userData.isAnimating = true;
        
        // Get impact direction from physics object velocity
        const impactDirection = new THREE.Vector3(
            physicsObj.body.velocity.x,
            physicsObj.body.velocity.y,
            physicsObj.body.velocity.z
        ).normalize();
        
        // Get bone direction for better impact response
        const bonePositions = bone.geometry.attributes.position.array;
        const boneDirection = new THREE.Vector3(
            bonePositions[3] - bonePositions[0],
            bonePositions[4] - bonePositions[1],
            bonePositions[5] - bonePositions[2]
        ).normalize();
        
        // Calculate impact force based on object velocity
        const impactForce = new THREE.Vector3(
            physicsObj.body.velocity.x,
            physicsObj.body.velocity.y,
            physicsObj.body.velocity.z
        ).length() * 0.1;
        
        // Apply different animations based on selected preset
        switch (animationPreset) {
            case 'bounce':
                animateBounce(bone, impactDirection, impactForce);
                break;
            case 'wobble':
                animateWobble(bone, impactDirection, impactForce);
                break;
            case 'squash':
                animateSquash(bone, impactDirection, impactForce);
                break;
            case 'jiggle':
                animateJiggle(bone, impactDirection, impactForce);
                break;
            default:
                animateBounce(bone, impactDirection, impactForce);
        }
        
        // Add visual and sound effects
        if (particlesToggle.checked) {
            createCollisionParticles(characterBone.colliders[0].position);
        }
        
        if (soundToggle.checked) {
            playCollisionSound(boneType);
        }
        
        // Flash the mesh
        if (characterMesh) {
            const originalColor = characterMesh.material.color || new THREE.Color(1, 1, 1);
            
            characterMesh.material.emissive = new THREE.Color(0.3, 0.3, 0.3);
            
            gsap.delayedCall(0.3, () => {
                characterMesh.material.emissive = new THREE.Color(0, 0, 0);
            });
        }
    }
    
    // Collision animation: Bounce
    function animateBounce(bone, impactDirection, impactForce) {
        const positions = bone.geometry.attributes.position.array;
        const originalPositions = Array.from(positions);
        
        // Calculate new end position with impact
        const newEndPos = {
            x: positions[3] + impactDirection.x * impactForce,
            y: positions[4] + impactDirection.y * impactForce,
            z: positions[5] + impactDirection.z * impactForce
        };
        
        // Animate to impact position quickly
        gsap.to(positions, {
            3: newEndPos.x,
            4: newEndPos.y,
            5: newEndPos.z,
            duration: 0.2,
            ease: "power2.out",
            onUpdate: () => {
                bone.geometry.attributes.position.needsUpdate = true;
                updateMeshVertices(bone);
            },
            onComplete: () => {
                // Then bounce back with elastic effect
                gsap.to(positions, {
                    3: originalPositions[3],
                    4: originalPositions[4],
                    5: originalPositions[5],
                    duration: 1.0,
                    ease: "elastic.out(1, 0.3)",
                    onUpdate: () => {
                        bone.geometry.attributes.position.needsUpdate = true;
                        updateMeshVertices(bone);
                    },
                    onComplete: () => {
                        bone.userData.isAnimating = false;
                    }
                });
            }
        });
    }
    
    // Collision animation: Wobble
    function animateWobble(bone, impactDirection, impactForce) {
        const positions = bone.geometry.attributes.position.array;
        const originalPositions = Array.from(positions);
        
        // Series of oscillating motions
        const timeline = gsap.timeline({
            onComplete: () => {
                bone.userData.isAnimating = false;
            }
        });
        
        const wobbleAmount = impactForce * 0.7;
        
        for (let i = 0; i < 4; i++) {
            const direction = i % 2 === 0 ? 1 : -1;
            const decay = 1 - (i * 0.2);
            
            timeline.to(positions, {
                3: originalPositions[3] + (impactDirection.x * wobbleAmount * direction * decay),
                4: originalPositions[4] + (impactDirection.y * wobbleAmount * direction * decay),
                5: originalPositions[5] + (impactDirection.z * wobbleAmount * direction * decay),
                duration: 0.15,
                ease: "sine.inOut",
                onUpdate: () => {
                    bone.geometry.attributes.position.needsUpdate = true;
                    updateMeshVertices(bone);
                }
            });
        }
        
        // Return to original position
        timeline.to(positions, {
            3: originalPositions[3],
            4: originalPositions[4],
            5: originalPositions[5],
            duration: 0.2,
            ease: "power1.inOut",
            onUpdate: () => {
                bone.geometry.attributes.position.needsUpdate = true;
                updateMeshVertices(bone);
            }
        });
    }
    
    // Collision animation: Squash
    function animateSquash(bone, impactDirection, impactForce) {
        const positions = bone.geometry.attributes.position.array;
        const originalPositions = Array.from(positions);
        
        // Calculate bone vector
        const boneVector = {
            x: positions[3] - positions[0],
            y: positions[4] - positions[1],
            z: positions[5] - positions[2]
        };
        
        // Calculate perpendicular vector (for squash direction)
        const perpVector = {
            x: -boneVector.y,
            y: boneVector.x,
            z: boneVector.z
        };
        
        // Normalize perp vector
        const length = Math.sqrt(perpVector.x * perpVector.x + perpVector.y * perpVector.y + perpVector.z * perpVector.z);
        perpVector.x /= length;
        perpVector.y /= length;
        perpVector.z /= length;
        
        // First squash (flatten)
        gsap.to(positions, {
            3: positions[0] + boneVector.x * 0.7, // Shorten
            4: positions[1] + boneVector.y * 0.7,
            5: positions[2] + boneVector.z * 0.7,
            duration: 0.2,
            ease: "power2.out",
            onUpdate: () => {
                bone.geometry.attributes.position.needsUpdate = true;
                updateMeshVertices(bone);
            },
            onComplete: () => {
                // Then stretch perpendicular
                gsap.to(positions, {
                    3: positions[0] + boneVector.x * 0.7 + perpVector.x * impactForce,
                    4: positions[1] + boneVector.y * 0.7 + perpVector.y * impactForce,
                    5: positions[2] + boneVector.z * 0.7 + perpVector.z * impactForce,
                    duration: 0.2,
                    ease: "power1.out",
                    onUpdate: () => {
                        bone.geometry.attributes.position.needsUpdate = true;
                        updateMeshVertices(bone);
                    },
                    onComplete: () => {
                        // Return to original
                        gsap.to(positions, {
                            3: originalPositions[3],
                            4: originalPositions[4],
                            5: originalPositions[5],
                            duration: 0.6,
                            ease: "elastic.out(1, 0.3)",
                            onUpdate: () => {
                                bone.geometry.attributes.position.needsUpdate = true;
                                updateMeshVertices(bone);
                            },
                            onComplete: () => {
                                bone.userData.isAnimating = false;
                            }
                        });
                    }
                });
            }
        });
    }
    
    // Collision animation: Jiggle
    function animateJiggle(bone, impactDirection, impactForce) {
        const positions = bone.geometry.attributes.position.array;
        const originalPositions = Array.from(positions);
        
        // Create random jiggle positions around the impact point
        const timeline = gsap.timeline({
            onComplete: () => {
                bone.userData.isAnimating = false;
            }
        });
        
        // Initial impact
        timeline.to(positions, {
            3: positions[3] + impactDirection.x * impactForce,
            4: positions[4] + impactDirection.y * impactForce,
            5: positions[5] + impactDirection.z * impactForce,
            duration: 0.15,
            ease: "power2.out",
            onUpdate: () => {
                bone.geometry.attributes.position.needsUpdate = true;
                updateMeshVertices(bone);
            }
        });
        
        // Random jiggle motion
        for (let i = 0; i < 5; i++) {
            const jiggleAmount = impactForce * 0.5 * (1 - i * 0.15);
            
            timeline.to(positions, {
                3: originalPositions[3] + (Math.random() - 0.5) * jiggleAmount,
                4: originalPositions[4] + (Math.random() - 0.5) * jiggleAmount,
                5: originalPositions[5] + (Math.random() - 0.5) * jiggleAmount,
                duration: 0.1,
                ease: "none",
                onUpdate: () => {
                    bone.geometry.attributes.position.needsUpdate = true;
                    updateMeshVertices(bone);
                }
            });
        }
        
        // Return to original position
        timeline.to(positions, {
            3: originalPositions[3],
            4: originalPositions[4],
            5: originalPositions[5],
            duration: 0.3,
            ease: "power1.inOut",
            onUpdate: () => {
                bone.geometry.attributes.position.needsUpdate = true;
                updateMeshVertices(bone);
            }
        });
    }
    
    // Create particle effect at collision point
    function createCollisionParticles(position) {
        if (!currentScene) return;
        
        const particleCount = 8 + Math.floor(Math.random() * 8);
        
        for (let i = 0; i < particleCount; i++) {
            // Create a small particle sprite
            const geometry = new THREE.SphereGeometry(0.1, 8, 8);
            const material = new THREE.MeshBasicMaterial({
                color: Math.random() > 0.5 ? 0xffff00 : 0xff8800,
                transparent: true,
                opacity: 0.8
            });
            
            const particle = new THREE.Mesh(geometry, material);
            particle.position.copy(position);
            
            currentScene.add(particle);
            
            // Random direction with slight upward bias
            const angle = Math.random() * Math.PI * 2;
            const speed = 0.05 + Math.random() * 0.1;
            const velocityX = Math.cos(angle) * speed;
            const velocityY = Math.sin(angle) * speed + 0.05;
            const velocityZ = (Math.random() - 0.5) * speed;
            
            // Animate particle
            gsap.to(particle.position, {
                x: particle.position.x + velocityX * 10,
                y: particle.position.y + velocityY * 10,
                z: particle.position.z + velocityZ * 10,
                duration: 0.8 + Math.random() * 0.5,
                ease: "power1.out"
            });
            
            gsap.to(particle.material, {
                opacity: 0,
                duration: 0.8 + Math.random() * 0.5,
                onComplete: () => {
                    currentScene.remove(particle);
                    particle.geometry.dispose();
                    particle.material.dispose();
                }
            });
        }
    }
    
    // Play appropriate sound effect for collision
    function playCollisionSound(boneType) {
        if (!audioContext) {
            try {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
                createCollisionSounds();
            } catch (e) {
                console.error("Web Audio API not supported:", e);
                return;
            }
        }
        
        let sound;
        
        // Select sound based on bone type
        switch (boneType) {
            case 'head':
                sound = collisionSounds.head;
                break;
            case 'leftArm':
            case 'rightArm':
                sound = collisionSounds.arms;
                break;
            case 'leftLeg':
            case 'rightLeg':
                sound = collisionSounds.legs;
                break;
            case 'primary':
                sound = collisionSounds.primary;
                break;
            default:
                sound = collisionSounds.generic;
        }
        
        if (sound) {
            // Create oscillator and gain nodes
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            // Configure sound
            oscillator.type = sound.type;
            oscillator.frequency.setValueAtTime(sound.frequency, audioContext.currentTime);
            
            if (sound.sweep) {
                oscillator.frequency.exponentialRampToValueAtTime(
                    sound.sweep.target, 
                    audioContext.currentTime + sound.sweep.duration
                );
            }
            
            // Set volume envelope
            gainNode.gain.setValueAtTime(0, audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(sound.volume, audioContext.currentTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + sound.duration);
            
            // Connect and play
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.start();
            oscillator.stop(audioContext.currentTime + sound.duration);
        }
    }
    
    // Create collision sound effects
    function createCollisionSounds() {
        collisionSounds = {
            generic: {
                type: 'sine',
                frequency: 300,
                volume: 0.3,
                duration: 0.3,
                sweep: {
                    target: 150,
                    duration: 0.3
                }
            },
            head: {
                type: 'sine',
                frequency: 400,
                volume: 0.4,
                duration: 0.4,
                sweep: {
                    target: 200,
                    duration: 0.4
                }
            },
            arms: {
                type: 'triangle',
                frequency: 350,
                volume: 0.25,
                duration: 0.25,
                sweep: {
                    target: 250,
                    duration: 0.25
                }
            },
            legs: {
                type: 'square',
                frequency: 250,
                volume: 0.35,
                duration: 0.35,
                sweep: {
                    target: 150,
                    duration: 0.35
                }
            },
            primary: {
                type: 'sawtooth',
                frequency: 220,
                volume: 0.45,
                duration: 0.5,
                sweep: {
                    target: 110,
                    duration: 0.5
                }
            }
        };
    }
    
    // Update mesh vertices when a bone is animated
    function updateMeshVertices(bone) {
        if (!characterMesh) return;
        
        // Get bone data
        const positions = bone.geometry.attributes.position.array;
        const boneOrigin = new THREE.Vector2(positions[0], positions[1]);
        const boneEnd = new THREE.Vector2(positions[3], positions[4]);
        
        // Update character mesh to follow bone movement
        const meshPositions = characterMesh.geometry.attributes.position.array;
        const influenceRadius = 2.0;
        
        for (let i = 0; i < meshPositions.length; i += 3) {
            const vertexVector = new THREE.Vector2(
                meshPositions[i],
                meshPositions[i + 1]
            );
            
            const distance = distanceToLine(vertexVector, boneOrigin, boneEnd);
            
            if (distance < influenceRadius) {
                const influence = 1 - (distance / influenceRadius);
                const followRatio = 0.3 * influence;
                
                // Move vertex in the direction the bone moved
                const vertexToBone = new THREE.Vector2(
                    boneEnd.x - vertexVector.x,
                    boneEnd.y - vertexVector.y
                );
                
                meshPositions[i] += vertexToBone.x * followRatio;
                meshPositions[i + 1] += vertexToBone.y * followRatio;
            }
        }
        
        characterMesh.geometry.attributes.position.needsUpdate = true;
        
        // Update colliders position
        updateBoneColliders(bone);
    }
    
    function updateBoneColliders(bone) {
        // Find the bone in characterBones
        const characterBone = characterBones.find(cb => cb.bone.uuid === bone.uuid);
        if (characterBone && characterBone.colliders.length > 0) {
            const positions = bone.geometry.attributes.position.array;
            const endPoint = new THREE.Vector3(positions[3], positions[4], positions[5]);
            characterBone.colliders.forEach(collider => {
                collider.position.copy(endPoint);
            });
        }
    }
    
    function distanceToLine(point, lineStart, lineEnd) {
        const lineVector = lineEnd.clone().sub(lineStart);
        const pointVector = point.clone().sub(lineStart);
        const lineLengthSq = lineVector.lengthSq();
        
        if (lineLengthSq === 0) return pointVector.length();
        
        const t = Math.max(0, Math.min(1, pointVector.dot(lineVector) / lineLengthSq));
        const projection = lineStart.clone().add(lineVector.multiplyScalar(t));
        
        return point.distanceTo(projection);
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