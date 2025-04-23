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

    // Add LLM section elements to the DOM
    const uploadSection = document.querySelector('.upload-section');
    const llmSection = document.createElement('div');
    llmSection.className = 'llm-section';
    llmSection.innerHTML = `
        <h2>Generate Character with AI</h2>
        <div class="llm-input-container">
            <input type="text" id="llmPromptInput" placeholder="Describe the character you want to create...">
            <button id="generateWithLLMBtn">Generate Character</button>
        </div>
        <div class="llm-examples">
            <div class="llm-example">A cute cartoon cat with big eyes</div>
            <div class="llm-example">A cartoon robot with a square head</div>
            <div class="llm-example">A funny cartoon dinosaur standing upright</div>
            <div class="llm-example">A cartoon character with four arms</div>
        </div>
        <div class="processing-steps">
            <div class="step" id="step-generate">1. Generate</div>
            <div class="step" id="step-process">2. Process</div>
            <div class="step" id="step-analyze">3. Analyze</div>
            <div class="step" id="step-3d">4. Create 3D</div>
        </div>
    `;
    
    // Insert LLM section before the result section
    const resultSection = document.querySelector('.result-section');
    resultSection.parentNode.insertBefore(llmSection, resultSection);
    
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
                        preloader.style.display = 'none';
                    } catch (error) {
                        console.error("Error in pose detection:", error);
                        // Even if pose detection fails, try to create 3D spline
                        updateProcessingStep('step-3d');
                        await create3DSplineFromOutline(originalImage.src);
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