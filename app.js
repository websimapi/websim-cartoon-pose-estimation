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

    // Scene elements
    const sceneCanvas = document.getElementById('sceneCanvas');
    const sceneCtx = sceneCanvas.getContext('2d');
    const resetSceneBtn = document.getElementById('resetSceneBtn');
    const sceneSelect = document.getElementById('sceneSelect');
    const showCollisionToggle = document.getElementById('showCollisionToggle');

    // Scene variables
    let characterSprite = null;
    let characterOutline = [];
    let characterScale = 1;
    let characterPosition = { x: 100, y: 0 };
    let characterVelocity = { x: 0, y: 0 };
    let characterDirection = 1; // 1 = right, -1 = left
    let characterState = 'idle'; // idle, walking, jumping
    let isJumping = false;
    let isOnGround = false;
    let keyStates = {};
    let currentScene = "forest";
    let sceneObjects = [];
    let parallaxLayers = [];
    let gravity = 0.5;
    
    // New physics and animation properties
    let characterDeformation = { x: 1, y: 1 }; // Squash and stretch factors
    let characterRotation = 0; // Rotation during impacts
    let characterBones = []; // Store character bone structure
    let impactForce = { x: 0, y: 0 }; // Force vector from collisions
    let lastCollisionTime = 0; // Track time of last collision for animation timing
    let characterElasticity = 0.3; // Bounce factor (0-1)
    let characterMass = 1; // Mass factor for physics calculations
    let characterFriction = 0.1; // Friction when on ground

    // Get LLM elements
    const llmPromptInput = document.getElementById('llmPromptInput');
    const generateWithLLMBtn = document.getElementById('generateWithLLMBtn');
    const llmExamples = document.querySelectorAll('.llm-example');
    const processingSteps = document.querySelectorAll('.step');

    let detectedPose = null;
    let detectedObjects = null;
    let originalImage = null;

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
            setupSceneWithCurrentCharacter();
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
        try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            canvas.width = image.width;
            canvas.height = image.height;
            
            // Draw the original image
            ctx.drawImage(image, 0, 0);
            
            // Get image data
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            
            // Improved background removal with multiple approaches
            
            // 1. Find the most common background color (assuming it's the majority color)
            const colorCounts = {};
            for (let i = 0; i < data.length; i += 4) {
                // Skip fully transparent pixels
                if (data[i + 3] === 0) continue;
                
                // Create a color key with some rounding to group similar colors
                const r = Math.floor(data[i] / 10) * 10;
                const g = Math.floor(data[i + 1] / 10) * 10;
                const b = Math.floor(data[i + 2] / 10) * 10;
                const colorKey = `${r},${g},${b}`;
                
                colorCounts[colorKey] = (colorCounts[colorKey] || 0) + 1;
            }
            
            // Find the most frequent color (likely the background)
            let mostFrequentColor = null;
            let maxCount = 0;
            
            for (const colorKey in colorCounts) {
                if (colorCounts[colorKey] > maxCount) {
                    mostFrequentColor = colorKey;
                    maxCount = colorCounts[colorKey];
                }
            }
            
            // Parse the most frequent color
            let bgColor = { r: 0, g: 0, b: 0 };
            if (mostFrequentColor) {
                const [r, g, b] = mostFrequentColor.split(',').map(Number);
                bgColor = { r, g, b };
            }
            
            console.log("Detected background color:", bgColor);
            
            // Check if it's likely a blue background (with some tolerance)
            const isBlueBackground = bgColor.b > bgColor.r + 30 && bgColor.b > bgColor.g + 15;
            
            // 2. Process pixels with adaptive color removal
            const tolerance = isBlueBackground ? 40 : 20; // Higher tolerance for blue backgrounds
            
            for (let i = 0; i < data.length; i += 4) {
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                
                // Distance from background color
                const colorDistance = Math.sqrt(
                    Math.pow(r - bgColor.r, 2) + 
                    Math.pow(g - bgColor.g, 2) + 
                    Math.pow(b - bgColor.b, 2)
                );
                
                // Additional blue-specific checks for light blue backgrounds
                const isBlue = b > r + 30 && b > g + 15 && b > 120;
                
                // Make pixel transparent if it matches background criteria
                if (colorDistance < tolerance || isBlue) {
                    data[i + 3] = 0; // Set alpha to 0 (transparent)
                }
            }
            
            // 3. Apply edge-aware smoothing to improve the edges
            for (let y = 1; y < canvas.height - 1; y++) {
                for (let x = 1; x < canvas.width - 1; x++) {
                    const idx = (y * canvas.width + x) * 4;
                    
                    // Skip fully transparent or fully opaque pixels
                    if (data[idx + 3] === 0 || data[idx + 3] === 255) continue;
                    
                    // Check surrounding pixels
                    let transparentNeighbors = 0;
                    let opaqueNeighbors = 0;
                    
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            if (dx === 0 && dy === 0) continue;
                            
                            const nx = x + dx;
                            const ny = y + dy;
                            if (nx < 0 || nx >= canvas.width || ny < 0 || ny >= canvas.height) continue;
                            
                            const nIdx = (ny * canvas.width + nx) * 4;
                            if (data[nIdx + 3] < 10) {
                                transparentNeighbors++;
                            } else if (data[nIdx + 3] > 200) {
                                opaqueNeighbors++;
                            }
                        }
                    }
                    
                    // Improve edge based on neighbor counts
                    if (transparentNeighbors > 5) {
                        data[idx + 3] = 0; // More transparent neighbors -> make transparent
                    } else if (opaqueNeighbors > 5) {
                        data[idx + 3] = 255; // More opaque neighbors -> make opaque
                    }
                }
            }
            
            // Put the processed image data back to canvas
            ctx.putImageData(imageData, 0, 0);
            
            // Update the input canvas with processed image
            inputCanvas.width = canvas.width;
            inputCanvas.height = canvas.height;
            const inputCtx = inputCanvas.getContext('2d');
            inputCtx.clearRect(0, 0, inputCanvas.width, inputCanvas.height);
            inputCtx.drawImage(canvas, 0, 0);
            
            // Set the original image to the processed canvas
            const processedImageUrl = canvas.toDataURL('image/png');
            
            // Create a new image with the processed data to ensure it's fully loaded
            const processedImage = new Image();
            processedImage.crossOrigin = "Anonymous";
            
            processedImage.onload = async () => {
                originalImage = processedImage;
                
                // Continue processing with sequence control
                updateProcessingStep('step-analyze');
                
                // Wait for the image to be fully rendered before pose detection
                setTimeout(async () => {
                    try {
                        await detectPoseAndObjects();
                        updateProcessingStep('step-3d');
                        await create3DSplineFromOutline(originalImage.src);
                        setupSceneWithCurrentCharacter();
                        preloader.style.display = 'none';
                    } catch (error) {
                        console.error("Error in pose detection:", error);
                        // Even if pose detection fails, try to create 3D spline
                        updateProcessingStep('step-3d');
                        await create3DSplineFromOutline(originalImage.src);
                        setupSceneWithCurrentCharacter();
                        preloader.style.display = 'none';
                    }
                }, 500); // Wait 500ms to ensure the image is fully processed
            };
            
            processedImage.onerror = () => {
                console.error("Error loading processed image");
                preloader.style.display = 'none';
            };
            
            processedImage.src = processedImageUrl;
            
        } catch (error) {
            console.error("Image processing error:", error);
            preloader.style.display = 'none';
            alert("Error processing image: " + error.message);
        }
    }

    // Improved pose detection with better error handling for cartoon characters
    async function detectPoseAndObjects() {
        if (!originalImage) {
            console.error('No image available for detection');
            return;
        }

        clearPreviousResults();

        try {
            console.log("Starting pose detection...");
            // Pose detection with enhanced parameters for cartoon images
            const poseEstimation = await poseModel.estimatePoses(originalImage, {
                modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING,
                enableSmoothing: true,
                minPoseScore: 0.15,  // Lower threshold for cartoon characters
                multiPoseMaxDimension: 256
            });
            
            console.log("Pose detection result:", poseEstimation);
            
            // Object detection
            const objectDetection = await objectModel.detect(originalImage, {
                score: 0.3,  // Lower threshold
                maxResults: 10
            });
            
            console.log("Object detection result:", objectDetection);

            // If no pose detected, attempt to create a basic pose estimation
            if (!poseEstimation.length) {
                console.log("No pose detected, creating fallback pose");
                // Create a fallback pose based on the image dimensions
                const fallbackPose = createFallbackPose(originalImage);
                detectedPose = fallbackPose;
                detectedObjects = objectDetection;
                
                // Draw the fallback pose
                drawPoseKeypoints(fallbackPose);
                resultText.textContent = 'Limited pose detection for cartoon character.';
            } else {
                detectedPose = poseEstimation[0];
                detectedObjects = objectDetection;
                
                drawPoseKeypoints(detectedPose);
                analyzeHandObjects(detectedPose, objectDetection);
            }
        } catch (error) {
            console.error('Analysis error:', error);
            resultText.textContent = 'Failed to detect pose';
            
            // Create fallback pose if detection fails
            const fallbackPose = createFallbackPose(originalImage);
            detectedPose = fallbackPose;
            drawPoseKeypoints(fallbackPose);
        }
    }

    // Create a basic pose estimation for cartoon characters when detection fails
    function createFallbackPose(image) {
        const centerX = image.width / 2;
        const centerY = image.height / 2;
        const headY = centerY - image.height * 0.25;
        const footY = centerY + image.height * 0.4;
        
        return {
            keypoints: [
                { name: 'nose', x: centerX, y: headY, score: 0.9 },
                { name: 'left_eye', x: centerX - 20, y: headY - 10, score: 0.8 },
                { name: 'right_eye', x: centerX + 20, y: headY - 10, score: 0.8 },
                { name: 'left_ear', x: centerX - 40, y: headY, score: 0.7 },
                { name: 'right_ear', x: centerX + 40, y: headY, score: 0.7 },
                { name: 'left_shoulder', x: centerX - 60, y: centerY - 50, score: 0.9 },
                { name: 'right_shoulder', x: centerX + 60, y: centerY - 50, score: 0.9 },
                { name: 'left_elbow', x: centerX - 90, y: centerY, score: 0.8 },
                { name: 'right_elbow', x: centerX + 90, y: centerY, score: 0.8 },
                { name: 'left_wrist', x: centerX - 110, y: centerY + 50, score: 0.7 },
                { name: 'right_wrist', x: centerX + 110, y: centerY + 50, score: 0.7 },
                { name: 'left_hip', x: centerX - 40, y: centerY + 80, score: 0.9 },
                { name: 'right_hip', x: centerX + 40, y: centerY + 80, score: 0.9 },
                { name: 'left_knee', x: centerX - 50, y: centerY + 150, score: 0.8 },
                { name: 'right_knee', x: centerX + 50, y: centerY + 150, score: 0.8 },
                { name: 'left_ankle', x: centerX - 55, y: footY, score: 0.7 },
                { name: 'right_ankle', x: centerX + 55, y: footY, score: 0.7 }
            ],
            score: 0.7
        };
    }

    function drawPoseKeypoints(pose) {
        // Redraw original image
        ctx.clearRect(0, 0, inputCanvas.width, inputCanvas.height);
        ctx.drawImage(originalImage, 0, 0, originalImage.width, originalImage.height);
        
        // Draw pose keypoints
        pose.keypoints.forEach(keypoint => {
            if (keypoint.score > 0.5) {
                ctx.beginPath();
                // Increased point size to 10 pixels
                ctx.arc(keypoint.x, keypoint.y, 10, 0, 2 * Math.PI);
                
                // Set point color based on body part
                ctx.fillStyle = keypointColors[keypoint.name] || 'gray';
                ctx.fill();
            }
        });
    }

    function analyzeHandObjects(pose, objects) {
        const leftShoulder = pose.keypoints.find(kp => kp.name === 'left_shoulder');
        const rightShoulder = pose.keypoints.find(kp => kp.name === 'right_shoulder');
        const leftWrist = pose.keypoints.find(kp => kp.name === 'left_wrist');
        const rightWrist = pose.keypoints.find(kp => kp.name === 'right_wrist');

        let keyPointsAnalysis = 'Body Points:\n';
        let handAnalysis = 'Hand Position:\n';
        let objectAnalysis = 'Detected Objects:\n';

        // Check arm spread (by shoulders)
        if (leftShoulder && rightShoulder) {
            const shoulderDistance = Math.abs(leftShoulder.x - rightShoulder.x);
            handAnalysis += `Distance between shoulders: ${Math.round(shoulderDistance)} pixels\n`;
            handAnalysis += 'Arms spread to sides\n';
        }

        // Analyze body points with colored circles
        pose.keypoints.forEach(keypoint => {
            if (keypoint.score > 0.5) {
                const colorSpan = document.createElement('span');
                colorSpan.style.display = 'inline-block';
                colorSpan.style.width = '12px';
                colorSpan.style.height = '12px';
                colorSpan.style.borderRadius = '50%';
                colorSpan.style.backgroundColor = keypointColors[keypoint.name] || 'gray';
                colorSpan.style.marginRight = '5px';
                colorSpan.style.verticalAlign = 'middle';

                const textSpan = document.createElement('span');
                textSpan.textContent = `${keypoint.name}: x=${Math.round(keypoint.x)}, y=${Math.round(keypoint.y)}`;

                const keypointDiv = document.createElement('div');
                keypointDiv.appendChild(colorSpan);
                keypointDiv.appendChild(textSpan);

                keyPointsAnalysis += keypointDiv.outerHTML + '\n';
            }
        });

        // Analyze hands
        if (leftWrist) {
            handAnalysis += `Left Hand (Coordinates): x=${Math.round(leftWrist.x)}, y=${Math.round(leftWrist.y)}\n`;
        }
        if (rightWrist) {
            handAnalysis += `Right Hand (Coordinates): x=${Math.round(rightWrist.x)}, y=${Math.round(rightWrist.y)}\n`;
        }

        // More aggressive filtering for cartoon images
        const interestingObjects = [
            { name: 'bottle', hand: 'left' },
            { name: 'wine glass', hand: 'right' }
        ];

        let detectedHandObjects = [];

        interestingObjects.forEach(intObj => {
            const matchingObjects = objects.filter(obj => 
                obj.class === intObj.name && obj.score > 0.3  // Lowered threshold
            );

            matchingObjects.forEach(obj => {
                const handKeypoint = intObj.hand === 'left' ? leftWrist : rightWrist;
                
                if (handKeypoint) {
                    // Increase threshold to account for cartoon image differences
                    const isNear = isObjectNearHand(handKeypoint, obj, 250);  // Increased distance
                    
                    if (isNear) {
                        detectedHandObjects.push({
                            ...obj,
                            hand: intObj.hand
                        });
                    }
                }
            });
        });

        // Analyze detected objects in hands
        detectedHandObjects.forEach(obj => {
            objectAnalysis += `${obj.hand === 'left' ? 'Left Hand' : 'Right Hand'}: ${obj.class} (${Math.round(obj.score * 100)}%):\n`;
            objectAnalysis += `  Position: x=${Math.round(obj.bbox[0])}, y=${Math.round(obj.bbox[1])}\n`;
            objectAnalysis += `  Size: ${Math.round(obj.bbox[2])}x${Math.round(obj.bbox[3])}\n`;
        });

        // Combine all analyses
        resultText.innerHTML = keyPointsAnalysis + '\n' + handAnalysis;
        objectDetectionResult.textContent = objectAnalysis;

        // Visualize detected objects
        detectedHandObjects.forEach(obj => {
            const [x, y, width, height] = obj.bbox;
            const objectBox = document.createElement('div');
            objectBox.className = 'object-box';
            objectBox.style.position = 'absolute';
            objectBox.style.left = `${x}px`;
            objectBox.style.top = `${y}px`;
            objectBox.style.width = `${width}px`;
            objectBox.style.height = `${height}px`;
            
            const label = document.createElement('div');
            label.textContent = `${obj.hand === 'left' ? 'Left Hand' : 'Right Hand'}: ${obj.class}`;
            label.className = 'object-box-label';
            
            objectBox.appendChild(label);
            document.querySelector('.canvas-container').appendChild(objectBox);
        });

        // Visualize all detected objects when find items button is clicked
        objects.filter(obj => 
            (obj.class === 'bottle' || obj.class === 'wine glass') && obj.score > 0.5
        ).forEach(obj => {
            const [x, y, width, height] = obj.bbox;
            const objectBox = document.createElement('div');
            objectBox.className = 'object-box';
            objectBox.style.position = 'absolute';
            objectBox.style.left = `${x}px`;
            objectBox.style.top = `${y}px`;
            objectBox.style.width = `${width}px`;
            objectBox.style.height = `${height}px`;
            
            const label = document.createElement('div');
            label.textContent = obj.class;
            label.className = 'object-box-label';
            
            objectBox.appendChild(label);
            document.querySelector('.canvas-container').appendChild(objectBox);
        });
    }

    // Helper function to check object proximity to hand
    function isObjectNearHand(handKeypoint, object, threshold = 250) {
        const [objX, objY] = object.bbox;
        const distance = Math.sqrt(
            Math.pow(handKeypoint.x - objX, 2) + 
            Math.pow(handKeypoint.y - objY, 2)
        );
        return distance < threshold;
    }

    function drawOutline(imageSrc, callback) {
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
            const outlinePixels = new Set();
            const filledPixels = new Set();

            function isTransparent(x, y) {
                const index = (y * canvas.width + x) * 4 + 3;
                return pixels[index] < 10; 
            }

            // Determine outline
            for (let y = 1; y < canvas.height - 1; y++) {
                for (let x = 1; x < canvas.width - 1; x++) {
                    const index = (y * canvas.width + x) * 4 + 3;
                    if (pixels[index] > 10) { 
                        if (isTransparent(x - 1, y) || isTransparent(x + 1, y) || 
                            isTransparent(x, y - 1) || isTransparent(x, y + 1)) {
                            outlinePixels.add(`${x},${y}`);
                        } else {
                            filledPixels.add(`${x},${y}`);
                        }
                    }
                }
            }

            // Flood fill from outline to find interior
            function floodFill(startX, startY) {
                const toFill = new Set();
                const queue = [[startX, startY]];
                const visited = new Set();

                while (queue.length > 0) {
                    const [x, y] = queue.pop();
                    const key = `${x},${y}`;

                    if (visited.has(key) || outlinePixels.has(key)) continue;

                    visited.add(key);
                    toFill.add(key);

                    const neighbors = [
                        [x-1, y], [x+1, y], 
                        [x, y-1], [x, y+1]
                    ];

                    neighbors.forEach(([nx, ny]) => {
                        if (nx >= 0 && nx < canvas.width && 
                            ny >= 0 && ny < canvas.height &&
                            !visited.has(`${nx},${ny}`) &&
                            !outlinePixels.has(`${nx},${ny}`)) {
                            const neighborIndex = (ny * canvas.width + nx) * 4 + 3;
                            if (pixels[neighborIndex] > 10) {
                                queue.push([nx, ny]);
                            }
                        }
                    });
                }

                return toFill;
            }

            // Find a starting point for flood fill
            let startX = -1, startY = -1;
            for (let y = 1; y < canvas.height - 1 && startX === -1; y++) {
                for (let x = 1; x < canvas.width - 1 && startX === -1; x++) {
                    if (filledPixels.has(`${x},${y}`)) {
                        startX = x;
                        startY = y;
                    }
                }
            }

            // Fill the interior with semi-transparent blue
            if (startX !== -1) {
                const interiorPixels = floodFill(startX, startY);
                interiorPixels.forEach(point => {
                    const [x, y] = point.split(",").map(Number);
                    const index = (y * canvas.width + x) * 4;
                    // Only fill non-transparent pixels
                    if (pixels[index + 3] > 10) {
                        pixels[index] = 0;     // R
                        pixels[index + 1] = 0;  // G
                        pixels[index + 2] = 255; // B
                        pixels[index + 3] = 100; // Alpha (semi-transparent)
                    }
                });
            }

            // Draw blue outline
            ctx.strokeStyle = "blue";
            ctx.lineWidth = 2;
            ctx.beginPath();

            outlinePixels.forEach(point => {
                const [x, y] = point.split(",").map(Number);
                ctx.strokeRect(x, y, 1, 1);
            });

            ctx.stroke();

            // Update image data
            ctx.putImageData(imageData, 0, 0);

            // Update the input canvas with the outlined and filled image
            inputCanvas.width = canvas.width;
            inputCanvas.height = canvas.height;
            const inputCtx = inputCanvas.getContext('2d');
            inputCtx.drawImage(canvas, 0, 0);
        };
        img.onerror = function () {
            console.error('Error loading image for outline');
        };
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
                const visited = new Set();
                const boundaryPoints = [];

                // Systematic scanning with more aggressive boundary detection
                for (let y = 0; y < canvas.height; y++) {
                    for (let x = 0; x < canvas.width; x++) {
                        const index = (y * canvas.width + x) * 4 + 3;
                        const key = `${x},${y}`;

                        if (!visited.has(key) && pixels[index] > 10) {
                            // Check more extensively around the point
                            if (isBoundaryPoint(pixels, x, y, canvas.width, canvas.height)) {
                                boundaryPoints.push({ x, y });
                                visited.add(key);
                            }
                        }
                    }
                }

                return boundaryPoints;
            }

            // More comprehensive boundary point detection
            function isBoundaryPoint(pixels, x, y, width, height) {
                const checkPoints = [
                    { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
                    { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
                    { dx: -1, dy: -1 }, { dx: 1, dy: -1 },
                    { dx: -1, dy: 1 }, { dx: 1, dy: 1 }
                ];

                // Count transparent/low-alpha neighbors
                const transparentNeighbors = checkPoints.filter(point => {
                    const nx = x + point.dx;
                    const ny = y + point.dy;

                    // Boundary check
                    if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
                        return true;
                    }

                    const neighborIndex = (ny * width + nx) * 4 + 3;
                    return pixels[neighborIndex] < 10;
                }).length;

                // More generous boundary condition
                return transparentNeighbors >= 3;
            }

            // Trace outline with more comprehensive path following
            function traceOutlinePath(points) {
                if (points.length <= 2) return points;

                const tracedPath = [points[0]];
                let currentPoint = points[0];

                // Directional tracing preferences
                const directions = [
                    { dx: 0, dy: -1 }, { dx: 1, dy: -1 },
                    { dx: 1, dy: 0 }, { dx: 1, dy: 1 },
                    { dx: 0, dy: 1 }, { dx: -1, dy: 1 },
                    { dx: -1, dy: 0 }, { dx: -1, dy: -1 }
                ];

                const visited = new Set([`${currentPoint.x},${currentPoint.y}`]);
                const maxIterations = Math.min(points.length * 10, canvas.width * canvas.height);

                for (let iteration = 0; iteration < maxIterations; iteration++) {
                    let bestNextPoint = null;
                    let minDistance = Infinity;

                    // Find the nearest unvisited point in preferred directions
                    for (const point of points) {
                        const key = `${point.x},${point.y}`;
                        if (!visited.has(key)) {
                            const distance = Math.sqrt(
                                Math.pow(point.x - currentPoint.x, 2) + 
                                Math.pow(point.y - currentPoint.y, 2)
                            );

                            // Prefer points in similar directional flow
                            const directionMatch = directions.some(dir => 
                                Math.abs(point.x - currentPoint.x) === Math.abs(dir.dx) &&
                                Math.abs(point.y - currentPoint.y) === Math.abs(dir.dy)
                            );

                            if (distance < minDistance && (directionMatch || distance < 50)) {
                                bestNextPoint = point;
                                minDistance = distance;
                            }
                        }
                    }

                    if (bestNextPoint) {
                        tracedPath.push(bestNextPoint);
                        visited.add(`${bestNextPoint.x},${bestNextPoint.y}`);
                        currentPoint = bestNextPoint;
                    } else {
                        break;
                    }
                }

                return tracedPath;
            }

            // Ramer-Douglas-Peucker algorithm for point reduction
            function simplifyPath(points, tolerance) {
                if (points.length <= 2) return points;

                // Find the point with the maximum distance from the line between the first and last points
                let maxDistance = 0;
                let maxIndex = 0;
                const start = points[0];
                const end = points[points.length - 1];

                for (let i = 1; i < points.length - 1; i++) {
                    const distance = perpendicularDistance(points[i], start, end);
                    if (distance > maxDistance) {
                        maxDistance = distance;
                        maxIndex = i;
                    }
                }

                // If the maximum distance is greater than the tolerance, recursively simplify
                if (maxDistance > tolerance) {
                    const leftSubPath = simplifyPath(points.slice(0, maxIndex + 1), tolerance);
                    const rightSubPath = simplifyPath(points.slice(maxIndex), tolerance);

                    // Combine the results, removing the duplicate point at the junction
                    return [...leftSubPath.slice(0, -1), ...rightSubPath];
                }

                // If no point is far enough from the line, return just the start and end points
                return [start, end];
            }

            // Calculate perpendicular distance from a point to a line
            function perpendicularDistance(point, lineStart, lineEnd) {
                const A = point.x - lineStart.x;
                const B = point.y - lineStart.y;
                const C = lineEnd.x - lineStart.x;
                const D = lineEnd.y - lineStart.y;

                const dot = A * C + B * D;
                const lenSq = C * C + D * D;
                let param = -1;
                if (lenSq !== 0) {
                    param = dot / lenSq;
                }

                let xx, yy;

                if (param < 0) {
                    xx = lineStart.x;
                    yy = lineStart.y;
                } else if (param > 1) {
                    xx = lineEnd.x;
                    yy = lineEnd.y;
                } else {
                    xx = lineStart.x + param * C;
                    yy = lineStart.y + param * D;
                }

                const dx = point.x - xx;
                const dy = point.y - yy;
                return Math.sqrt(dx * dx + dy * dy);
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

        // Enhanced 3D representation maintaining 2D planar characteristics
        const scene = new THREE.Scene();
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
                    // Detailed texture configuration
                    texture.wrapS = THREE.RepeatWrapping;
                    texture.wrapT = THREE.RepeatWrapping;
                    texture.repeat.set(1, 1);  
                    texture.minFilter = THREE.LinearFilter;
                    texture.magFilter = THREE.LinearFilter;

                    // Calculate precise image and outline boundaries
                    const outlineBounds = {
                        minX: Math.min(...points.map(p => p.x)),
                        maxX: Math.max(...points.map(p => p.x)),
                        minY: Math.min(...points.map(p => p.y)),
                        maxY: Math.max(...points.map(p => p.y))
                    };

                    const originalWidth = originalImage.width;
                    const originalHeight = originalImage.height;

                    // Calculate precise offsets from image edges to outline
                    const xOffset = outlineBounds.minX / originalWidth;
                    const yOffset = outlineBounds.minY / originalHeight;
                    const xScale = (outlineBounds.maxX - outlineBounds.minX) / originalWidth;
                    const yScale = (outlineBounds.maxY - outlineBounds.minY) / originalHeight;

                    // Create custom UV mapping
                    const uvs = new Float32Array(shapeGeometry.attributes.uv.array.length);
                    for (let i = 0; i < points.length; i++) {
                        // Precise UV mapping with offsets
                        uvs[i*2] = xOffset + ((points[i].x - outlineBounds.minX) / (outlineBounds.maxX - outlineBounds.minX)) * xScale;
                        uvs[i*2 + 1] = 1 - (yOffset + ((points[i].y - outlineBounds.minY) / (outlineBounds.maxY - outlineBounds.minY)) * yScale);
                    }
                    
                    shapeGeometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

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
                    scene.add(polygonMesh);

                    // Debug logging of UV mapping details
                    console.log('UV Mapping Details:', {
                        xOffset, 
                        yOffset, 
                        xScale, 
                        yScale,
                        originalWidth,
                        originalHeight,
                        outlineBounds
                    });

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
        camera.position.z = 10;  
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
            renderer.render(scene, camera);
        }
        animate();

        let skeletonGroup, bones = [], meshes = [];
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
            const bones = [];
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

            // Process points in order of distance from center
            for (const point of sortedPoints) {
                if (bones.length >= 12) break; // Maximum 12 bones

                if (!isAngleTooClose(point.angle)) {
                    // Determine bone type based on angle and position
                    let type = 'additional';
                    if (bones.length === 0) {
                        // First bone (largest protrusion) gets special treatment
                        type = 'primary';
                    } else if (point.angle > -Math.PI/6 && point.angle < Math.PI/6) {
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

                    bones.push({ point, type });
                    usedAngles.add(point.angle);
                }
            }

            // Create skeleton group
            skeletonGroup = new THREE.Group();
            scene.add(skeletonGroup);

            // Create bones with materials based on type
            bones.forEach(({ point, type }) => {
                const boneMaterial = new THREE.LineBasicMaterial({ 
                    color: getBoneColor(type),
                    linewidth: 5 
                });

                const boneGeometry = new THREE.BufferGeometry().setFromPoints([
                    new THREE.Vector3(0, 0, 0),
                    new THREE.Vector3(
                        -((point.x - centerPoint.x) / (width / 10)),
                        (point.y - centerPoint.y) / (height / 10),
                        0
                    )
                ]);

                const bone = new THREE.Line(boneGeometry, boneMaterial);
                bone.userData.type = type;
                bone.userData.originalPosition = boneGeometry.attributes.position.array.slice();
                skeletonGroup.add(bone);
            });

            // Show/hide bones toggle
            const showBonesToggle = document.getElementById('showBonesToggle');
            showBonesToggle.addEventListener('change', (e) => {
                skeletonGroup.visible = e.target.checked;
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
            if (polygonMesh) {
                const positions = polygonMesh.geometry.attributes.position.array;
                originalPositions.set('mesh', Array.from(positions));
            }

            // Store initial bone positions
            skeletonGroup.children.forEach(bone => {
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
                if (!skeletonGroup || !polygonMesh) return;

                const rect = renderer.domElement.getBoundingClientRect();
                mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
                mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

                // Convert mouse to world coordinates (ignore Z)
                raycaster.setFromCamera(mouse, camera);
                const mouseWorld = new THREE.Vector2(
                    raycaster.ray.direction.x,
                    raycaster.ray.direction.y
                ).normalize();

                skeletonGroup.children.forEach(bone => {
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
                    const bone = skeletonGroup.children.find(b => b.uuid === boneId);
                    if (bone) {
                        resetBoneAndMesh(bone);
                    }
                });
                activeBones.clear();
            });

            function deformBoneAndMesh(bone, mouseDirection, animate = false) {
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
                const meshPositions = polygonMesh.geometry.attributes.position.array;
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
                                    polygonMesh.geometry.attributes.position.needsUpdate = true;
                                }
                            });
                        } else {
                            meshPositions[i] = originalMeshPositions[i] + mouseDirection.x * deformAmount * influence;
                            meshPositions[i + 1] = originalMeshPositions[i + 1] + mouseDirection.y * deformAmount * influence;
                        }
                    }
                }
                polygonMesh.geometry.attributes.position.needsUpdate = true;
            }

            function resetBoneAndMesh(bone) {
                const originalPosition = originalPositions.get(bone.uuid);
                
                // Reset bone with enhanced bounce effect
                gsap.to(bone.geometry.attributes.position.array, {
                    3: originalPosition.end.x,
                    4: originalPosition.end.y,
                    duration: 1.2,
                    ease: "elastic.out(1, 0.3)", // Enhanced bounce effect
                    onUpdate: () => {
                        bone.geometry.attributes.position.needsUpdate = true;
                    }
                });

                // Reset affected mesh vertices with enhanced bounce
                const meshPositions = polygonMesh.geometry.attributes.position.array;
                const originalMeshPositions = originalPositions.get('mesh');
                const boneOrigin = new THREE.Vector2(originalPosition.start.x, originalPosition.start.y);
                const boneEnd = new THREE.Vector2(originalPosition.end.x, originalPosition.end.y);
                const influenceRadius = 2.0;

                for (let i = 0; i < meshPositions.length; i += 3) {
                    const vertexVector = new THREE.Vector2(
                        meshPositions[i],
                        meshPositions[i + 1]
                    );

                    const distance = distanceToLine(vertexVector, boneOrigin, boneEnd);
                    
                    if (distance < influenceRadius) {
                        gsap.to(meshPositions, {
                            [i]: originalMeshPositions[i],
                            [i + 1]: originalMeshPositions[i + 1],
                            duration: 1.2,
                            ease: "elastic.out(1, 0.3)", // Enhanced bounce effect
                            onUpdate: () => {
                                polygonMesh.geometry.attributes.position.needsUpdate = true;
                            }
                        });
                    }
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

        loader.load(
            originalImage.src, 
            (texture) => {
                // ...existing texture processing code...

                // After creating the polygon mesh
                if (polygonMesh) {
                    createSkeletonFromOutline();
                    setupCursorInteraction();
                }
            }
        );

        // Add axes helper
        const axesHelper = new THREE.AxesHelper(5);
        scene.add(axesHelper);

        // Show/hide axes toggle
        const showAxesToggle = document.getElementById('showAxesToggle');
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
            const outlinePoints = [];

            // Enhanced outline detection
            function detectOutline() {
                const visited = new Set();
                const boundaryPoints = [];

                // Systematic scanning with more aggressive boundary detection
                for (let y = 0; y < canvas.height; y++) {
                    for (let x = 0; x < canvas.width; x++) {
                        const index = (y * canvas.width + x) * 4 + 3;
                        const key = `${x},${y}`;

                        if (!visited.has(key) && pixels[index] > 10) {
                            // Check more extensively around the point
                            if (isBoundaryPoint(pixels, x, y, canvas.width, canvas.height)) {
                                boundaryPoints.push({ x, y });
                                visited.add(key);
                            }
                        }
                    }
                }

                return boundaryPoints;
            }

            // More comprehensive boundary point detection
            function isBoundaryPoint(pixels, x, y, width, height) {
                const checkPoints = [
                    { dx: -1, dy: 0 }, { dx: 1, dy: 0 },
                    { dx: 0, dy: -1 }, { dx: 0, dy: 1 },
                    { dx: -1, dy: -1 }, { dx: 1, dy: -1 },
                    { dx: -1, dy: 1 }, { dx: 1, dy: 1 }
                ];

                // Count transparent/low-alpha neighbors
                const transparentNeighbors = checkPoints.filter(point => {
                    const nx = x + point.dx;
                    const ny = y + point.dy;

                    // Boundary check
                    if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
                        return true;
                    }

                    const neighborIndex = (ny * width + nx) * 4 + 3;
                    return pixels[neighborIndex] < 10;
                }).length;

                // More generous boundary condition
                return transparentNeighbors >= 3;
            }

            // Trace outline with more comprehensive path following
            function traceOutlinePath(points) {
                if (points.length <= 2) return points;

                const tracedPath = [points[0]];
                let currentPoint = points[0];

                // Directional tracing preferences
                const directions = [
                    { dx: 0, dy: -1 }, { dx: 1, dy: -1 },
                    { dx: 1, dy: 0 }, { dx: 1, dy: 1 },
                    { dx: 0, dy: 1 }, { dx: -1, dy: 1 },
                    { dx: -1, dy: 0 }, { dx: -1, dy: -1 }
                ];

                const visited = new Set([`${currentPoint.x},${currentPoint.y}`]);
                const maxIterations = Math.min(points.length * 10, canvas.width * canvas.height);

                for (let iteration = 0; iteration < maxIterations; iteration++) {
                    let bestNextPoint = null;
                    let minDistance = Infinity;

                    // Find the nearest unvisited point in preferred directions
                    for (const point of points) {
                        const key = `${point.x},${point.y}`;
                        if (!visited.has(key)) {
                            const distance = Math.sqrt(
                                Math.pow(point.x - currentPoint.x, 2) + 
                                Math.pow(point.y - currentPoint.y, 2)
                            );

                            // Prefer points in similar directional flow
                            const directionMatch = directions.some(dir => 
                                Math.abs(point.x - currentPoint.x) === Math.abs(dir.dx) &&
                                Math.abs(point.y - currentPoint.y) === Math.abs(dir.dy)
                            );

                            if (distance < minDistance && (directionMatch || distance < 50)) {
                                bestNextPoint = point;
                                minDistance = distance;
                            }
                        }
                    }

                    if (bestNextPoint) {
                        tracedPath.push(bestNextPoint);
                        visited.add(`${bestNextPoint.x},${bestNextPoint.y}`);
                        currentPoint = bestNextPoint;
                    } else {
                        break;
                    }
                }

                return tracedPath;
            }

            // Ramer-Douglas-Peucker algorithm for point reduction
            function simplifyPath(points, tolerance) {
                if (points.length <= 2) return points;

                // Find the point with the maximum distance from the line between the first and last points
                let maxDistance = 0;
                let maxIndex = 0;
                const start = points[0];
                const end = points[points.length - 1];

                for (let i = 1; i < points.length - 1; i++) {
                    const distance = perpendicularDistance(points[i], start, end);
                    if (distance > maxDistance) {
                        maxDistance = distance;
                        maxIndex = i;
                    }
                }

                // If the maximum distance is greater than the tolerance, recursively simplify
                if (maxDistance > tolerance) {
                    const leftSubPath = simplifyPath(points.slice(0, maxIndex + 1), tolerance);
                    const rightSubPath = simplifyPath(points.slice(maxIndex), tolerance);

                    // Combine the results, removing the duplicate point at the junction
                    return [...leftSubPath.slice(0, -1), ...rightSubPath];
                }

                // If no point is far enough from the line, return just the start and end points
                return [start, end];
            }

            // Calculate perpendicular distance from a point to a line
            function perpendicularDistance(point, lineStart, lineEnd) {
                const A = point.x - lineStart.x;
                const B = point.y - lineStart.y;
                const C = lineEnd.x - lineStart.x;
                const D = lineEnd.y - lineStart.y;

                const dot = A * C + B * D;
                const lenSq = C * C + D * D;
                let param = -1;
                if (lenSq !== 0) {
                    param = dot / lenSq;
                }

                let xx, yy;

                if (param < 0) {
                    xx = lineStart.x;
                    yy = lineStart.y;
                } else if (param > 1) {
                    xx = lineEnd.x;
                    yy = lineEnd.y;
                } else {
                    xx = lineStart.x + param * C;
                    yy = lineStart.y + param * D;
                }

                const dx = point.x - xx;
                const dy = point.y - yy;
                return Math.sqrt(dx * dx + dy * dy);
            }

            // Main outline detection
            const boundaryPoints = detectOutline();
            const tracedPath = traceOutlinePath(boundaryPoints);
            const simplifiedPoints = simplifyPath(tracedPath, 10);  // Increased tolerance

            // Clear previous canvas and draw simplified outline
            inputCanvas.width = canvas.width;
            inputCanvas.height = canvas.height;
            const inputCtx = inputCanvas.getContext('2d');
            inputCtx.drawImage(img, 0, 0);

            // Draw simplified outline
            inputCtx.beginPath();
            inputCtx.moveTo(simplifiedPoints[0].x, simplifiedPoints[0].y);
            for (let i = 1; i < simplifiedPoints.length; i++) {
                inputCtx.lineTo(simplifiedPoints[i].x, simplifiedPoints[i].y);
            }
            inputCtx.closePath();
            inputCtx.strokeStyle = 'red';
            inputCtx.lineWidth = 2;
            inputCtx.stroke();

            // Fill the simplified outline, preserving transparent areas
            inputCtx.fillStyle = 'rgba(255, 0, 0, 0.2)';
            inputCtx.fill('evenodd');
        };
    }

    // Function to create the 2D scene with current character
    function setupSceneWithCurrentCharacter() {
        if (!originalImage) {
            console.warn("No character image available for the scene");
            return;
        }

        // Set up the 2D scene canvas
        sceneCanvas.width = sceneCanvas.clientWidth;
        sceneCanvas.height = sceneCanvas.clientHeight;

        // Create character sprite
        characterSprite = originalImage;
        
        // Extract outline for collision detection
        extractCharacterOutline(originalImage);
        
        // Reset character position
        resetCharacterPosition();
        
        // Initialize scene
        initializeScene(currentScene);
        
        // Start the animation loop
        if (!window.sceneAnimationStarted) {
            window.sceneAnimationStarted = true;
            animateScene();
        }
        
        // Add event listeners for controls
        setupSceneControls();
    }

    // Extract the character outline for collision detection
    function extractCharacterOutline(image) {
        const tempCanvas = document.createElement('canvas');
        const tempCtx = tempCanvas.getContext('2d');
        
        tempCanvas.width = image.width;
        tempCanvas.height = image.height;
        
        tempCtx.drawImage(image, 0, 0);
        
        const imageData = tempCtx.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
        const data = imageData.data;
        
        characterOutline = [];
        
        // Detect outline points (pixels that are not transparent and have transparent neighbors)
        for (let y = 0; y < tempCanvas.height; y++) {
            for (let x = 0; x < tempCanvas.width; x++) {
                const idx = (y * tempCanvas.width + x) * 4;
                
                // If pixel is not transparent
                if (data[idx + 3] > 50) {
                    // Check if it has transparent neighbors
                    const hasTransparentNeighbor = 
                        (x > 0 && data[idx - 4 + 3] < 50) || // left
                        (x < tempCanvas.width - 1 && data[idx + 4 + 3] < 50) || // right
                        (y > 0 && data[idx - tempCanvas.width * 4 + 3] < 50) || // top
                        (y < tempCanvas.height - 1 && data[idx + tempCanvas.width * 4 + 3] < 50); // bottom
                    
                    if (hasTransparentNeighbor) {
                        characterOutline.push({ x, y });
                    }
                }
            }
        }
        
        // Simplify outline for better performance
        characterOutline = simplifyCharacterOutline(characterOutline, 5);
        
        // Calculate appropriate scale based on image size and scene
        const maxDimension = Math.max(image.width, image.height);
        characterScale = 100 / maxDimension; // Target ~100px height in scene
        
        // Generate bone structure from outline
        generateCharacterBones();
    }
    
    // Function to simplify outline for collision detection
    function simplifyCharacterOutline(points, tolerance) {
        if (points.length <= 2) return points;
        
        // Implementation of Ramer-Douglas-Peucker algorithm
        // Find the point with the maximum distance from the line between the first and last points
        let maxDistance = 0;
        let maxIndex = 0;
        const start = points[0];
        const end = points[points.length - 1];
        
        for (let i = 1; i < points.length - 1; i++) {
            const distance = perpendicularDistance(points[i], start, end);
            if (distance > maxDistance) {
                maxDistance = distance;
                maxIndex = i;
            }
        }
        
        // If the maximum distance is greater than the tolerance, recursively simplify
        if (maxDistance > tolerance) {
            const leftSubPath = simplifyCharacterOutline(points.slice(0, maxIndex + 1), tolerance);
            const rightSubPath = simplifyCharacterOutline(points.slice(maxIndex), tolerance);
            
            // Combine the results, removing the duplicate point at the junction
            return [...leftSubPath.slice(0, -1), ...rightSubPath];
        }
        
        // If no point is far enough from the line, return just the start and end points
        return [start, end];
    }

    // Helper function to calculate perpendicular distance from a point to a line
    function perpendicularDistance(point, lineStart, lineEnd) {
        // Formula to calculate the perpendicular distance
        const A = point.x - lineStart.x;
        const B = point.y - lineStart.y;
        const C = lineEnd.x - lineStart.x;
        const D = lineEnd.y - lineStart.y;
        
        const dot = A * C + B * D;
        const lenSq = C * C + D * D;
        let param = -1;
        
        if (lenSq !== 0) {
            param = dot / lenSq;
        }
        
        let xx, yy;
        
        if (param < 0) {
            xx = lineStart.x;
            yy = lineStart.y;
        } else if (param > 1) {
            xx = lineEnd.x;
            yy = lineEnd.y;
        } else {
            xx = lineStart.x + param * C;
            yy = lineStart.y + param * D;
        }
        
        const dx = point.x - xx;
        const dy = point.y - yy;
        
        return Math.sqrt(dx * dx + dy * dy);
    }

    // Generate character bones based on outline
    function generateCharacterBones() {
        // Find center of mass
        const centerX = characterOutline.reduce((sum, pt) => sum + pt.x, 0) / characterOutline.length;
        const centerY = characterOutline.reduce((sum, pt) => sum + pt.y, 0) / characterOutline.length;
        
        // Calculate distances from center for all outline points
        const pointsWithDistance = characterOutline.map(pt => ({
            x: pt.x,
            y: pt.y,
            distance: Math.sqrt(Math.pow(pt.x - centerX, 2) + Math.pow(pt.y - centerY, 2)),
            angle: Math.atan2(pt.y - centerY, pt.x - centerX)
        }));
        
        // Sort by distance (largest first)
        const sortedPoints = [...pointsWithDistance].sort((a, b) => b.distance - a.distance);
        
        // Array to store bones (key protrusions from center)
        characterBones = [];
        const usedAngles = new Set();
        
        // Find key protrusions (bones)
        for (const point of sortedPoints) {
            if (characterBones.length >= 8) break; // Limit to 8 bones for performance
            
            // Check if this angle is too close to an existing bone
            const tooClose = Array.from(usedAngles).some(angle => {
                const angleDiff = Math.abs(angle - point.angle);
                return angleDiff < Math.PI / 9 || Math.abs(angleDiff - 2 * Math.PI) < Math.PI / 9;
            });
            
            if (!tooClose) {
                characterBones.push({
                    start: { x: centerX, y: centerY },
                    end: { x: point.x, y: point.y },
                    originalEnd: { x: point.x, y: point.y }, // Store original for reset
                    length: point.distance,
                    angle: point.angle,
                    deformation: 0 // Track deformation amount
                });
                
                usedAngles.add(point.angle);
            }
        }
        
        console.log("Generated character bones:", characterBones);
    }

    // Reset character position
    function resetCharacterPosition() {
        characterPosition = { x: 100, y: 0 };
        characterVelocity = { x: 0, y: 0 };
        characterDirection = 1;
        characterState = 'idle';
        isJumping = false;
    }

    // Initialize scene with specific theme
    function initializeScene(theme) {
        sceneObjects = [];
        parallaxLayers = [];
        
        switch(theme) {
            case "forest":
                createForestScene();
                break;
            case "city":
                createCityScene();
                break;
            case "beach":
                createBeachScene();
                break;
            default:
                createForestScene();
        }
    }

    // Create forest scene
    function createForestScene() {
        // Background gradient
        const skyGradient = sceneCtx.createLinearGradient(0, 0, 0, sceneCanvas.height);
        skyGradient.addColorStop(0, '#87CEEB'); // Sky blue
        skyGradient.addColorStop(0.7, '#B0E0E6'); // Powder blue
        
        // Ground
        sceneObjects.push({
            type: 'ground',
            x: 0,
            y: sceneCanvas.height - 50,
            width: sceneCanvas.width,
            height: 50,
            color: '#3A5F0B', // Forest green
            collision: true
        });
        
        // Parallax layers
        parallaxLayers = [
            {
                image: createForestBackgroundLayer('#496E2D', 3), // Far trees
                speed: 0.2,
                x: 0,
                y: sceneCanvas.height - 180
            },
            {
                image: createForestBackgroundLayer('#3A5F0B', 5), // Middle trees
                speed: 0.4,
                x: 0,
                y: sceneCanvas.height - 150
            },
            {
                image: createForestBackgroundLayer('#2E4A0B', 8), // Near trees
                speed: 0.6,
                x: 0,
                y: sceneCanvas.height - 130
            }
        ];
        
        // Add platforms
        for (let i = 0; i < 5; i++) {
            sceneObjects.push({
                type: 'platform',
                x: 200 + Math.random() * (sceneCanvas.width - 500),
                y: sceneCanvas.height - 100 - Math.random() * 150,
                width: 80 + Math.random() * 100,
                height: 20,
                color: '#7B5427', // Brown for logs
                collision: true
            });
        }
        
        // Add collectibles
        for (let i = 0; i < 8; i++) {
            sceneObjects.push({
                type: 'collectible',
                x: 150 + Math.random() * (sceneCanvas.width - 300),
                y: sceneCanvas.height - 150 - Math.random() * 150,
                width: 20,
                height: 20,
                color: '#FFD700', // Gold
                collision: false,
                collected: false
            });
        }
    }

    // Create a forest background layer with trees
    function createForestBackgroundLayer(color, treeCount) {
        const layerCanvas = document.createElement('canvas');
        const layerCtx = layerCanvas.getContext('2d');
        
        layerCanvas.width = sceneCanvas.width * 2; // Make it wider for seamless scrolling
        layerCanvas.height = 150;
        
        // Draw the trees
        for (let i = 0; i < treeCount; i++) {
            const treeHeight = 60 + Math.random() * 70;
            const treeWidth = 20 + Math.random() * 15;
            const x = Math.random() * layerCanvas.width;
            
            // Tree trunk
            layerCtx.fillStyle = '#5E3D28';
            layerCtx.fillRect(x - treeWidth/5, layerCanvas.height - treeHeight, treeWidth/2.5, treeHeight);
            
            // Tree crown
            layerCtx.fillStyle = color;
            layerCtx.beginPath();
            layerCtx.moveTo(x - treeWidth, layerCanvas.height - treeHeight + 10);
            layerCtx.lineTo(x, layerCanvas.height - treeHeight - 40);
            layerCtx.lineTo(x + treeWidth, layerCanvas.height - treeHeight + 10);
            layerCtx.fill();
            
            layerCtx.beginPath();
            layerCtx.moveTo(x - treeWidth * 0.8, layerCanvas.height - treeHeight - 15);
            layerCtx.lineTo(x, layerCanvas.height - treeHeight - 60);
            layerCtx.lineTo(x + treeWidth * 0.8, layerCanvas.height - treeHeight - 15);
            layerCtx.fill();
        }
        
        return layerCanvas;
    }

    // Create city scene
    function createCityScene() {
        // Background gradient for city
        const skyGradient = sceneCtx.createLinearGradient(0, 0, 0, sceneCanvas.height);
        skyGradient.addColorStop(0, '#1A237E'); // Dark blue
        skyGradient.addColorStop(0.7, '#3949AB'); // Lighter blue
        
        // Ground (street)
        sceneObjects.push({
            type: 'ground',
            x: 0,
            y: sceneCanvas.height - 50,
            width: sceneCanvas.width,
            height: 50,
            color: '#424242', // Asphalt gray
            collision: true
        });
        
        // Add buildings as parallax layers
        parallaxLayers = [
            {
                image: createCityBackgroundLayer('#0D47A1', 4), // Far buildings
                speed: 0.2,
                x: 0,
                y: sceneCanvas.height - 250
            },
            {
                image: createCityBackgroundLayer('#1565C0', 6), // Middle buildings
                speed: 0.4,
                x: 0,
                y: sceneCanvas.height - 200
            },
            {
                image: createCityBackgroundLayer('#1976D2', 8), // Near buildings
                speed: 0.6,
                x: 0,
                y: sceneCanvas.height - 150
            }
        ];
        
        // Add platforms (cars, benches, etc.)
        for (let i = 0; i < 6; i++) {
            sceneObjects.push({
                type: 'platform',
                x: 200 + Math.random() * (sceneCanvas.width - 400),
                y: sceneCanvas.height - 80 - Math.random() * 150,
                width: 60 + Math.random() * 80,
                height: 15,
                color: '#C62828', // Red for cars/benches
                collision: true
            });
        }
        
        // Add collectibles (coins, stars)
        for (let i = 0; i < 10; i++) {
            sceneObjects.push({
                type: 'collectible',
                x: 150 + Math.random() * (sceneCanvas.width - 300),
                y: sceneCanvas.height - 150 - Math.random() * 150,
                width: 15,
                height: 15,
                color: '#FFEB3B', // Yellow
                collision: false,
                collected: false
            });
        }
    }

    // Create a city background layer with buildings
    function createCityBackgroundLayer(color, buildingCount) {
        const layerCanvas = document.createElement('canvas');
        const layerCtx = layerCanvas.getContext('2d');
        
        layerCanvas.width = sceneCanvas.width * 2;
        layerCanvas.height = 250;
        
        // Draw buildings
        for (let i = 0; i < buildingCount; i++) {
            const buildingHeight = 80 + Math.random() * 150;
            const buildingWidth = 40 + Math.random() * 80;
            const x = Math.random() * layerCanvas.width;
            
            // Building
            layerCtx.fillStyle = color;
            layerCtx.fillRect(x, layerCanvas.height - buildingHeight, buildingWidth, buildingHeight);
            
            // Windows
            layerCtx.fillStyle = '#FFEB3B'; // Yellow windows
            const windowSize = 5;
            const windowSpacing = 10;
            
            for (let wy = layerCanvas.height - buildingHeight + 10; wy < layerCanvas.height - 10; wy += windowSpacing) {
                for (let wx = x + 10; wx < x + buildingWidth - 10; wx += windowSpacing) {
                    // Only draw some windows (random pattern)
                    if (Math.random() > 0.3) {
                        layerCtx.fillRect(wx, wy, windowSize, windowSize);
                    }
                }
            }
        }
        
        return layerCanvas;
    }

    // Create beach scene
    function createBeachScene() {
        // Background gradient for beach
        const skyGradient = sceneCtx.createLinearGradient(0, 0, 0, sceneCanvas.height);
        skyGradient.addColorStop(0, '#87CEEB'); // Sky blue
        skyGradient.addColorStop(0.7, '#ADD8E6'); // Light blue
        
        // Ground (sand)
        sceneObjects.push({
            type: 'ground',
            x: 0,
            y: sceneCanvas.height - 50,
            width: sceneCanvas.width,
            height: 50,
            color: '#F0E68C', // Khaki/sand color
            collision: true
        });
        
        // Ocean
        sceneObjects.push({
            type: 'water',
            x: sceneCanvas.width / 2,
            y: sceneCanvas.height - 40,
            width: sceneCanvas.width,
            height: 30,
            color: '#00BFFF', // Deep sky blue
            collision: false
        });
        
        // Add palm trees as parallax layers
        parallaxLayers = [
            {
                image: createBeachBackgroundLayer(3), // Far palms
                speed: 0.2,
                x: 0,
                y: sceneCanvas.height - 180
            },
            {
                image: createBeachBackgroundLayer(4), // Middle palms
                speed: 0.4,
                x: 0,
                y: sceneCanvas.height - 170
            },
            {
                image: createBeachBackgroundLayer(5), // Near palms
                speed: 0.6,
                x: 0,
                y: sceneCanvas.height - 160
            }
        ];
        
        // Add platforms (logs, rocks)
        for (let i = 0; i < 4; i++) {
            sceneObjects.push({
                type: 'platform',
                x: 200 + Math.random() * (sceneCanvas.width - 400),
                y: sceneCanvas.height - 90 - Math.random() * 120,
                width: 70 + Math.random() * 50,
                height: 15,
                color: '#8B4513', // Saddle brown for logs
                collision: true
            });
        }
        
        // Add collectibles (shells, treasures)
        for (let i = 0; i < 7; i++) {
            sceneObjects.push({
                type: 'collectible',
                x: 150 + Math.random() * (sceneCanvas.width - 300),
                y: sceneCanvas.height - 150 - Math.random() * 120,
                width: 15,
                height: 15,
                color: '#FF7F50', // Coral color
                collision: false,
                collected: false
            });
        }
    }

    // Create a beach background layer with palm trees
    function createBeachBackgroundLayer(treeCount) {
        const layerCanvas = document.createElement('canvas');
        const layerCtx = layerCanvas.getContext('2d');
        
        layerCanvas.width = sceneCanvas.width * 2;
        layerCanvas.height = 180;
        
        // Draw palm trees
        for (let i = 0; i < treeCount; i++) {
            const treeHeight = 80 + Math.random() * 60;
            const x = Math.random() * layerCanvas.width;
            
            // Tree trunk (curved)
            layerCtx.strokeStyle = '#8B4513';
            layerCtx.lineWidth = 8;
            layerCtx.beginPath();
            layerCtx.moveTo(x, layerCanvas.height);
            
            // Create a curved trunk
            const curveX = 20 + Math.random() * 20;
            const curveDir = Math.random() > 0.5 ? 1 : -1;
            
            layerCtx.bezierCurveTo(
                x + curveX * curveDir, layerCanvas.height - treeHeight / 3,
                x + curveX * curveDir, layerCanvas.height - treeHeight * 2/3,
                x, layerCanvas.height - treeHeight
            );
            layerCtx.stroke();
            
            // Palm leaves
            layerCtx.fillStyle = '#2E8B57'; // SeaGreen
            const leafCount = 5 + Math.floor(Math.random() * 3);
            
            for (let j = 0; j < leafCount; j++) {
                const angle = (j / leafCount) * Math.PI * 2;
                const leafLength = 30 + Math.random() * 20;
                
                layerCtx.beginPath();
                layerCtx.moveTo(x, layerCanvas.height - treeHeight);
                layerCtx.quadraticCurveTo(
                    x + Math.cos(angle) * leafLength * 0.6,
                    layerCanvas.height - treeHeight + Math.sin(angle) * leafLength * 0.6,
                    x + Math.cos(angle) * leafLength,
                    layerCanvas.height - treeHeight + Math.sin(angle) * leafLength
                );
                layerCtx.quadraticCurveTo(
                    x + Math.cos(angle + 0.2) * leafLength * 0.8,
                    layerCanvas.height - treeHeight + Math.sin(angle + 0.2) * leafLength * 0.8,
                    x, layerCanvas.height - treeHeight
                );
                layerCtx.fill();
            }
        }
        
        return layerCanvas;
    }

    // Set up controls for the scene
    function setupSceneControls() {
        // Keyboard controls
        window.addEventListener('keydown', (e) => {
            keyStates[e.code] = true;
            
            // Jump with space
            if ((e.code === 'Space' || e.code === 'ArrowUp') && isOnGround) {
                isJumping = true;
                characterVelocity.y = -12; // Jump velocity
                isOnGround = false;
            }
        });
        
        window.addEventListener('keyup', (e) => {
            keyStates[e.code] = false;
        });
        
        // Reset button
        resetSceneBtn.addEventListener('click', resetCharacterPosition);
        
        // Scene select
        sceneSelect.addEventListener('change', (e) => {
            currentScene = e.target.value;
            initializeScene(currentScene);
        });
    }

    // Animation loop for the scene
    function animateScene() {
        requestAnimationFrame(animateScene);
        
        // Handle movement based on key states
        handleCharacterMovement();
        
        // Apply physics
        applyPhysics();
        
        // Check collisions
        checkCollisions();
        
        // Render the scene
        renderScene();
    }

    // Handle character movement based on key states
    function handleCharacterMovement() {
        // Reset x velocity
        characterVelocity.x = 0;
        
        // Left/right movement
        if (keyStates['ArrowLeft'] || keyStates['KeyA']) {
            characterVelocity.x = -5;
            characterDirection = -1;
            characterState = 'walking';
        } else if (keyStates['ArrowRight'] || keyStates['KeyD']) {
            characterVelocity.x = 5;
            characterDirection = 1;
            characterState = 'walking';
        } else {
            characterState = 'idle';
        }
        
        // If we're jumping, update the state
        if (!isOnGround) {
            characterState = 'jumping';
        }
    }

    // Apply physics (gravity, velocity)
    function applyPhysics() {
        // Apply gravity
        characterVelocity.y += gravity;
        
        // Apply friction when on ground
        if (isOnGround) {
            characterVelocity.x *= (1 - characterFriction);
        }
        
        // Apply velocity to position
        characterPosition.x += characterVelocity.x;
        characterPosition.y += characterVelocity.y;
        
        // Apply terminal velocity
        const terminalVelocity = 12;
        characterVelocity.y = Math.min(characterVelocity.y, terminalVelocity);
        
        // Boundary checks
        // Left/right boundaries
        if (characterPosition.x < 0) {
            characterPosition.x = 0;
            characterVelocity.x = 0;
        } else if (characterPosition.x > sceneCanvas.width) {
            characterPosition.x = sceneCanvas.width;
            characterVelocity.x = 0;
        }
        
        // Bottom boundary (falls off screen)
        if (characterPosition.y > sceneCanvas.height) {
            resetCharacterPosition();
        }
        
        // Apply subtle squash and stretch based on vertical velocity
        if (!isOnGround) {
            const fallFactor = Math.min(Math.abs(characterVelocity.y) / 10, 1);
            characterDeformation = {
                x: 1 - fallFactor * 0.1,
                y: 1 + fallFactor * 0.1
            };
        }
    }

    // Enhanced collision detection with outline
    function checkCollisions() {
        isOnGround = false; // Reset ground status
        let collisionOccurred = false;
        
        // Calculate character bounds for broad phase
        const characterWidth = characterSprite.width * characterScale;
        const characterHeight = characterSprite.height * characterScale;
        
        const characterBounds = {
            left: characterPosition.x - characterWidth/2,
            right: characterPosition.x + characterWidth/2,
            top: characterPosition.y - characterHeight/2,
            bottom: characterPosition.y + characterHeight/2
        };
        
        // Reset deformation if no collision for a while
        if (Date.now() - lastCollisionTime > 500) {
            resetCharacterDeformation();
        }
        
        // Transform outline points to world space with current position and scale
        const worldOutline = characterOutline.map(point => ({
            x: characterPosition.x + (point.x - characterSprite.width/2) * characterScale * characterDeformation.x * characterDirection,
            y: characterPosition.y + (point.y - characterSprite.height/2) * characterScale * characterDeformation.y
        }));
        
        // Check collision with each object
        sceneObjects.forEach(obj => {
            if (!obj.collision) return;
            
            const objBounds = {
                left: obj.x - obj.width/2,
                right: obj.x + obj.width/2,
                top: obj.y - obj.height/2,
                bottom: obj.y + obj.height/2
            };
            
            // Broad phase (rectangle intersection test)
            if (characterBounds.right > objBounds.left && 
                characterBounds.left < objBounds.right && 
                characterBounds.bottom > objBounds.top && 
                characterBounds.top < objBounds.bottom) {
                
                // Detailed collision test using outline points
                const collisionPoints = [];
                
                // Check each outline point against object
                worldOutline.forEach(point => {
                    if (point.x >= objBounds.left && point.x <= objBounds.right &&
                        point.y >= objBounds.top && point.y <= objBounds.bottom) {
                        collisionPoints.push(point);
                    }
                });
                
                // If collision points found, handle collision response
                if (collisionPoints.length > 0) {
                    collisionOccurred = true;
                    lastCollisionTime = Date.now();
                    
                    // Calculate collision normal and penetration depth
                    const collisionInfo = calculateCollisionInfo(collisionPoints, objBounds);
                    
                    // Apply physics response
                    applyCollisionResponse(collisionInfo, obj);
                    
                    // Deform character based on collision
                    deformCharacterOnCollision(collisionInfo);
                }
            }
        });
        
        // Check collectibles
        sceneObjects.forEach(obj => {
            if (obj.type !== 'collectible' || obj.collected) return;
            
            const objBounds = {
                left: obj.x - obj.width/2,
                right: obj.x + obj.width/2,
                top: obj.y - obj.height/2,
                bottom: obj.y + obj.height/2
            };
            
            // Check for collision with collectible (using simpler rectangle collision)
            if (characterBounds.right > objBounds.left && 
                characterBounds.left < objBounds.right && 
                characterBounds.bottom > objBounds.top && 
                characterBounds.top < objBounds.bottom) {
                
                // Collect the item
                obj.collected = true;
                
                // Apply small "grow" deformation as visual feedback
                characterDeformation = { x: 1.1, y: 1.1 };
                setTimeout(() => {
                    characterDeformation = { x: 1, y: 1 };
                }, 300);
            }
        });
        
        // If no collision occurred, gradually restore character shape
        if (!collisionOccurred && Date.now() - lastCollisionTime > 200) {
            easeCharacterDeformation();
        }
    }

    // Calculate collision information (normal, depth)
    function calculateCollisionInfo(collisionPoints, objBounds) {
        // Find the average collision point
        const avgX = collisionPoints.reduce((sum, pt) => sum + pt.x, 0) / collisionPoints.length;
        const avgY = collisionPoints.reduce((sum, pt) => sum + pt.y, 0) / collisionPoints.length;
        
        // Calculate distances to each edge of the object
        const distToLeft = Math.abs(avgX - objBounds.left);
        const distToRight = Math.abs(avgX - objBounds.right);
        const distToTop = Math.abs(avgY - objBounds.top);
        const distToBottom = Math.abs(avgY - objBounds.bottom);
        
        // Determine collision normal based on the smallest distance
        let normal = { x: 0, y: 0 };
        let depth = 0;
        
        if (distToTop <= Math.min(distToLeft, distToRight, distToBottom)) {
            normal = { x: 0, y: -1 };
            depth = distToTop;
            isOnGround = characterVelocity.y >= 0; // Only count as on ground if falling
        } else if (distToBottom <= Math.min(distToLeft, distToRight)) {
            normal = { x: 0, y: 1 };
            depth = distToBottom;
        } else if (distToLeft <= distToRight) {
            normal = { x: -1, y: 0 };
            depth = distToLeft;
        } else {
            normal = { x: 1, y: 0 };
            depth = distToRight;
        }
        
        return {
            point: { x: avgX, y: avgY },
            normal,
            depth,
            count: collisionPoints.length
        };
    }

    // Apply physical response to collision
    function applyCollisionResponse(collisionInfo, obj) {
        // Calculate impact force based on velocity and collision normal
        const dotProduct = 
            characterVelocity.x * collisionInfo.normal.x + 
            characterVelocity.y * collisionInfo.normal.y;
        
        // No need to reverse velocity if already moving away from surface
        if (dotProduct < 0) {
            // Calculate reflection velocity with elasticity
            const newVelocityX = characterVelocity.x - (1 + characterElasticity) * dotProduct * collisionInfo.normal.x;
            const newVelocityY = characterVelocity.y - (1 + characterElasticity) * dotProduct * collisionInfo.normal.y;
            
            // Apply new velocity
            characterVelocity.x = newVelocityX;
            characterVelocity.y = newVelocityY;
            
            // Store impact force for animation
            impactForce = {
                x: -dotProduct * collisionInfo.normal.x * characterMass,
                y: -dotProduct * collisionInfo.normal.y * characterMass
            };
            
            // Apply position correction to prevent sinking
            characterPosition.x += collisionInfo.normal.x * (collisionInfo.depth + 0.1);
            characterPosition.y += collisionInfo.normal.y * (collisionInfo.depth + 0.1);
        }
        
        // Handle special cases
        if (collisionInfo.normal.y < 0) { // Top collision (landing)
            // Additional landing effects
            characterVelocity.y = 0; // Stop vertical movement
            isOnGround = true;
            
            // Apply landing squash effect
            const impactStrength = Math.min(1, Math.abs(dotProduct) / 10);
            characterDeformation = {
                x: 1 + impactStrength * 0.3,
                y: 1 - impactStrength * 0.2
            };
        }
        else if (collisionInfo.normal.x !== 0) { // Side collision
            // Apply side impact stretch
            const impactStrength = Math.min(1, Math.abs(dotProduct) / 8);
            characterDeformation = {
                x: 1 - impactStrength * 0.2 * Math.sign(collisionInfo.normal.x) * characterDirection,
                y: 1 + impactStrength * 0.1
            };
            
            // Apply a slight bounce rotation
            characterRotation = Math.sign(collisionInfo.normal.x) * -0.1 * impactStrength;
        }
    }

    // Deform character bones based on collision
    function deformCharacterOnCollision(collisionInfo) {
        // Deform character bones based on collision direction and force
        if (!characterBones.length) return;
        
        // Calculate impact direction from character center
        const impactVector = {
            x: collisionInfo.point.x - characterPosition.x,
            y: collisionInfo.point.y - characterPosition.y
        };
        
        // Normalize impact vector
        const impactLength = Math.sqrt(impactVector.x * impactVector.x + impactVector.y * impactVector.y);
        if (impactLength > 0) {
            impactVector.x /= impactLength;
            impactVector.y /= impactLength;
        }
        
        // Calculate impact angle
        const impactAngle = Math.atan2(impactVector.y, impactVector.x * characterDirection);
        
        // Deform bones based on their proximity to impact angle
        characterBones.forEach(bone => {
            // Calculate angle difference (accounting for wrap-around)
            let angleDiff = Math.abs(bone.angle - impactAngle);
            if (angleDiff > Math.PI) {
                angleDiff = 2 * Math.PI - angleDiff;
            }
            
            // Apply deformation based on angle proximity (more deformation for closer bones)
            const deformationFactor = Math.max(0, 1 - angleDiff / (Math.PI / 2));
            const impactStrength = Math.min(1, Math.abs(impactForce.x) + Math.abs(impactForce.y));
            
            // Apply deformation
            bone.deformation = deformationFactor * impactStrength * 0.3;
            
            // Deform bone end point
            bone.end.x = bone.originalEnd.x - impactVector.x * bone.deformation * bone.length;
            bone.end.y = bone.originalEnd.y - impactVector.y * bone.deformation * bone.length;
        });
    }

    // Reset character deformation gradually
    function easeCharacterDeformation() {
        // Ease back to normal shape
        characterDeformation.x = characterDeformation.x * 0.9 + 1 * 0.1;
        characterDeformation.y = characterDeformation.y * 0.9 + 1 * 0.1;
        
        // Reset rotation
        characterRotation *= 0.9;
        
        // Reset bone deformations
        characterBones.forEach(bone => {
            bone.deformation *= 0.9;
            
            // Interpolate back to original position
            bone.end.x = bone.end.x * 0.9 + bone.originalEnd.x * 0.1;
            bone.end.y = bone.end.y * 0.9 + bone.originalEnd.y * 0.1;
        });
    }

    // Complete reset of character deformation
    function resetCharacterDeformation() {
        characterDeformation = { x: 1, y: 1 };
        characterRotation = 0;
        
        // Reset bones to original state
        characterBones.forEach(bone => {
            bone.deformation = 0;
            bone.end.x = bone.originalEnd.x;
            bone.end.y = bone.originalEnd.y;
        });
    }

    // Enhanced character rendering with deformation
    function renderCharacter() {
        if (!characterSprite) return;
        
        const characterWidth = characterSprite.width * characterScale * characterDeformation.x;
        const characterHeight = characterSprite.height * characterScale * characterDeformation.y;
        
        sceneCtx.save();
        
        // Position at character location
        sceneCtx.translate(characterPosition.x, characterPosition.y);
        
        // Apply rotation
        sceneCtx.rotate(characterRotation);
        
        // Flip based on direction
        sceneCtx.scale(characterDirection, 1);
        
        // Apply animation based on state
        if (characterState === 'walking') {
            // Walking animation (bobbing up and down)
            const walkCycle = (Date.now() % 1000) / 1000;
            const bobAmount = Math.sin(walkCycle * Math.PI * 2) * 3;
            sceneCtx.translate(0, -bobAmount);
        } else if (characterState === 'jumping') {
            // Jump animation (slight spin)
            const jumpProgress = Math.min(1, Math.abs(characterVelocity.y) / 12);
            const rotationAmount = jumpProgress * 0.2 * Math.sign(characterVelocity.y);
            sceneCtx.rotate(rotationAmount);
        }
        
        // Draw character
        sceneCtx.drawImage(
            characterSprite, 
            -characterWidth/2, 
            -characterHeight/2, 
            characterWidth, 
            characterHeight
        );
        
        // Draw character collision outline if enabled
        if (showCollisionToggle.checked) {
            // Draw bounding box
            sceneCtx.strokeStyle = 'rgba(0, 255, 0, 0.7)';
            sceneCtx.lineWidth = 1;
            sceneCtx.strokeRect(
                -characterWidth/2, 
                -characterHeight/2, 
                characterWidth, 
                characterHeight
            );
            
            // Draw character center point
            sceneCtx.fillStyle = 'red';
            sceneCtx.beginPath();
            sceneCtx.arc(0, 0, 3, 0, Math.PI * 2);
            sceneCtx.fill();
            
            // Draw character outline
            sceneCtx.strokeStyle = 'rgba(255, 255, 0, 0.7)';
            sceneCtx.beginPath();
            
            // Transform outline points with current deformation
            characterOutline.forEach((point, i) => {
                const x = (point.x - characterSprite.width/2) * characterScale * characterDeformation.x;
                const y = (point.y - characterSprite.height/2) * characterScale * characterDeformation.y;
                
                if (i === 0) {
                    sceneCtx.moveTo(x, y);
                } else {
                    sceneCtx.lineTo(x, y);
                }
            });
            
            sceneCtx.closePath();
            sceneCtx.stroke();
            
            // Draw bones
            characterBones.forEach(bone => {
                const startX = (bone.start.x - characterSprite.width/2) * characterScale * characterDeformation.x;
                const startY = (bone.start.y - characterSprite.height/2) * characterScale * characterDeformation.y;
                
                const endX = (bone.end.x - characterSprite.width/2) * characterScale * characterDeformation.x;
                const endY = (bone.end.y - characterSprite.height/2) * characterScale * characterDeformation.y;
                
                sceneCtx.strokeStyle = 'rgba(255, 0, 255, 0.7)';
                sceneCtx.lineWidth = 2;
                sceneCtx.beginPath();
                sceneCtx.moveTo(startX, startY);
                sceneCtx.lineTo(endX, endY);
                sceneCtx.stroke();
                
                // Draw bone joint
                sceneCtx.fillStyle = 'rgba(255, 0, 255, 0.7)';
                sceneCtx.beginPath();
                sceneCtx.arc(endX, endY, 4, 0, Math.PI * 2);
                sceneCtx.fill();
            });
        }
        
        sceneCtx.restore();
    }

    // Enhanced scene rendering
    function renderScene() {
        sceneCtx.clearRect(0, 0, sceneCanvas.width, sceneCanvas.height);
        
        // Draw background gradient based on current scene
        let skyGradient;
        switch(currentScene) {
            case "forest":
                skyGradient = sceneCtx.createLinearGradient(0, 0, 0, sceneCanvas.height);
                skyGradient.addColorStop(0, '#87CEEB');
                skyGradient.addColorStop(0.7, '#B0E0E6');
                break;
            case "city":
                skyGradient = sceneCtx.createLinearGradient(0, 0, 0, sceneCanvas.height);
                skyGradient.addColorStop(0, '#1A237E');
                skyGradient.addColorStop(0.7, '#3949AB');
                break;
            case "beach":
                skyGradient = sceneCtx.createLinearGradient(0, 0, 0, sceneCanvas.height);
                skyGradient.addColorStop(0, '#87CEEB');
                skyGradient.addColorStop(0.7, '#ADD8E6');
                break;
        }
        
        sceneCtx.fillStyle = skyGradient;
        sceneCtx.fillRect(0, 0, sceneCanvas.width, sceneCanvas.height);
        
        // Draw parallax layers
        parallaxLayers.forEach(layer => {
            // Create parallax effect based on character position
            const offsetX = (characterPosition.x * layer.speed) % layer.image.width;
            
            // Draw layer twice to create seamless scrolling
            sceneCtx.drawImage(layer.image, -offsetX, layer.y);
            sceneCtx.drawImage(layer.image, layer.image.width - offsetX, layer.y);
        });
        
        // Draw scene objects
        sceneObjects.forEach(obj => {
            if (obj.type === 'collectible' && obj.collected) return;
            
            sceneCtx.fillStyle = obj.color;
            
            // Different rendering based on object type
            if (obj.type === 'water') {
                // Draw water with wave effect
                sceneCtx.beginPath();
                
                for (let x = obj.x - obj.width/2; x <= obj.x + obj.width/2; x += 20) {
                    const waveHeight = Math.sin(x/30 + Date.now()/500) * 5;
                    
                    if (x === obj.x - obj.width/2) {
                        sceneCtx.moveTo(x, obj.y + waveHeight);
                    } else {
                        sceneCtx.lineTo(x, obj.y + waveHeight);
                    }
                }
                
                // Complete the shape
                sceneCtx.lineTo(obj.x + obj.width/2, obj.y + obj.height);
                sceneCtx.lineTo(obj.x - obj.width/2, obj.y + obj.height);
                sceneCtx.closePath();
                
                sceneCtx.fill();
            } else if (obj.type === 'collectible') {
                // Draw collectible with pulsing animation
                const pulse = 1 + Math.sin(Date.now() / 200) * 0.2;
                const pulseWidth = obj.width * pulse;
                const pulseHeight = obj.height * pulse;
                
                sceneCtx.beginPath();
                sceneCtx.arc(obj.x, obj.y, pulseWidth/2, 0, Math.PI * 2);
                sceneCtx.fill();
            } else {
                // Standard rectangle drawing
                sceneCtx.fillRect(
                    obj.x - obj.width/2, 
                    obj.y - obj.height/2, 
                    obj.width, 
                    obj.height
                );
            }
            
            // Draw collision zones if enabled
            if (showCollisionToggle.checked && obj.collision) {
                sceneCtx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
                sceneCtx.lineWidth = 2;
                sceneCtx.strokeRect(
                    obj.x - obj.width/2, 
                    obj.y - obj.height/2, 
                    obj.width, 
                    obj.height
                );
            }
        });
        
        // Draw character with deformation
        renderCharacter();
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

    const buttonStyle = document.createElement('style');
    buttonStyle.textContent = `
#simplifyOutlineBtn {
    background-color: #6f42c1;
    margin-left: 10px;
}

#simplifyOutlineBtn:hover {
    background-color: #5a32a3;
}
`;
    document.head.appendChild(buttonStyle);
});