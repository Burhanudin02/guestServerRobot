
// import OpenAI from "openai";
const OpenAI = require("openai");
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { exec } = require('child_process');
const { spawn } = require('child_process');
const fs = require('fs');
const yaml = require('js-yaml');
const net = require('net');
const { default: flattenColorPalette } = require('tailwindcss/lib/util/flattenColorPalette');
const { json } = require("stream/consumers");
const PORT = 5005;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const client = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});


let mainWindow;
let idleTimeout;
let wakewordProcess;

let spawnCounter = 0;
let spawnThreshold = 24; // Set to 24 as requested
let childProcesses = [];
let navigationCheckInterval;



function createWindow() {
  mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    fullscreen: true,
    frame: false,
    kiosk: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.loadFile('../front-end/index.html');

  // Reset idle timer on mouse move or key press
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.executeJavaScript(`
      document.addEventListener('mousemove', () => window.resetIdleTimer());
      document.addEventListener('keydown', () => window.resetIdleTimer());
    `);
  });

  mainWindow.webContents.on('console-message', (event, level, message) => {
    if (!message.includes('window.resetIdleTimer is not a function')) {
      console.log(`[Renderer] ${message}`);
    }
  });

  // Start idle timer
  resetIdleTimer();
}



function checkSpawnCondition() {
  return new Promise((resolve) => {
    const cmd = `ros2 topic echo --once /navigate_to_pose/_action/feedback | grep "distance_remaining:" | awk '{print $2}'`;

    const child = exec(cmd, (error, stdout, stderr) => {
      if (timeoutReached) {
        // Already handled by timeout
        return;
      }

      clearTimeout(timeout);
      
      if (error) {
        console.error(`[Navigation Check Error] ${error}`);
        resolve(false);
        return;
      }

      const distanceStr = stdout.trim();
      const distance = parseFloat(distanceStr);
      
      // console.log(`[Navigation Check] Distance remaining: ${distance}`);
      
      const shouldIncrement = !isNaN(distance) && distance < 0.1;
      resolve(shouldIncrement);
    });

    let timeoutReached = false;
    const timeout = setTimeout(() => {
      timeoutReached = true;
      child.kill('SIGTERM'); // Kill if no output
      console.warn('[Navigation Check] No feedback received, assuming distance = 0');
      const distance = 0;
      const shouldIncrement = distance < 0.1;
      resolve(shouldIncrement);
    }, 3000); // Adjust timeout duration (ms) as needed
  });
}

// Function to increment spawn counter with condition check
async function incrementSpawnCounter() {
  try {
    // console.log(`[DEBUG] spawnCounter before check: ${spawnCounter}, threshold: ${spawnThreshold}`);
    
    const shouldIncrement = await checkSpawnCondition();
    
    if (shouldIncrement) {
      // spawnCounter ++;
      spawnCounter = 0;
      console.log(`[Spawn Counter] Incremented: ${spawnCounter}/${spawnThreshold}`);
      
      // Check if threshold reached (24)
      if (spawnCounter >= spawnThreshold) {
        onPatrolActivated();
        spawnCounter = 0; // Reset counter after activation
      }
    } else {
      // Reset to 0 if distance is greater than 0.1 (robot is moving/making progress)
      if (spawnCounter > 0) {
        console.log(`[Spawn Counter] Reset to 0 - Robot is making progress`);
        spawnCounter = 0;
      }
    }
  } catch (error) {
    console.error(`[Spawn Counter] Error in incrementSpawnCounter:`, error);
    console.error(`[DEBUG] spawnCounter value during error: ${typeof spawnCounter} - ${spawnCounter}`);
  }
}

// Start periodic navigation checking every 5 seconds
function startNavigationMonitoring() {
  navigationCheckInterval = setInterval(async () => {
    try {
      await incrementSpawnCounter();
    } catch (error) {
      console.error(`[Navigation Monitor] Error during check:`, error);
    }
  }, 5000); // 5 seconds
  
  console.log(`[Navigation Monitor] Started - checking every 5 seconds`);
}

// Patrol activation function - customize this for your needs
function onPatrolActivated() {
  console.log(`[PATROL ACTIVATED] Threshold of ${spawnThreshold} reached!`);

  let random_locations;
  try {
    const file = fs.readFileSync(path.join(__dirname, '..', 'config', 'coordinat2.yaml'), 'utf8');
    random_locations = yaml.load(file);
  } catch (e) {
    console.error('Failed to load YAML:', e.message);
    return;
  }

  if (!random_locations || Object.keys(random_locations).length === 0) {
    console.error('No locations found in YAML!');
    return;
  }

  // Pick a random room
  const rooms = Object.keys(random_locations);
  const randomRoom = rooms[Math.floor(Math.random() * rooms.length)];
  console.log(`Random patrol room: ${randomRoom}`);

  // Navigate to it
  navigateToRoom(randomRoom);

  const ttsMessage = `Next destination will be ${randomRoom}`;
  const proc = spawn('python3', [path.join(__dirname, '..', 'scripts', 'process_audio.py'), '--speak_response', ttsMessage]);

  proc.stdout.on('data', data => {
    console.log(`[TTS Output] ${data.toString().trim()}`);
  });

  proc.stderr.on('data', err => {
    console.error(`[TTS Error] ${err.toString().trim()}`);
  });

  proc.on('close', code => {
    console.log(`[TTS Finished] Exit code ${code}`);
  });

  // Reset counter after activation
  spawnCounter = 0;
}
// Enhanced spawn function with counter tracking
function spawnChildWithCounter(command, args = [], options = {}) {
  const child = spawn(command, args, options);
  
  // Add to tracking array
  childProcesses.push({
    process: child,
    pid: child.pid,
    command: command,
    args: args,
    startTime: new Date()
  });
  
  // Note: Counter increment is now handled by navigation monitoring
  // No longer incrementing on every spawn
  
  // Handle child process events
  child.on('close', (code) => {
    console.log(`[Child Process] ${child.pid} exited with code ${code}`);
    // Remove from tracking array
    childProcesses = childProcesses.filter(cp => cp.pid !== child.pid);
  });
  
  child.on('error', (err) => {
    console.error(`[Child Process Error] ${child.pid}: ${err}`);
    // Remove from tracking array
    childProcesses = childProcesses.filter(cp => cp.pid !== child.pid);
  });
  
  return child;
}

// Function to start wakeword detection
function startWakewordDetection() {
  const wakewordScript = path.join(__dirname, '..', 'scripts', 'wakeword_listener.py');
  wakewordProcess = spawn('python3', [wakewordScript]);
  
  wakewordProcess.stdout.on('data', (data) => {
    const message = data.toString().trim();
    console.log(`[Wakeword] ${message}`);
    
    if (message === 'wakeword_detected') {
      console.log('[Wakeword] Detected! Triggering voice activation...');
      // Send to renderer process to start recording
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('wakeword-detected');
      }
    }
  });
  
  wakewordProcess.stderr.on('data', (data) => {
    console.error(`[Wakeword Error] ${data.toString().trim()}`);
  });
  
  wakewordProcess.on('close', (code) => {
    console.log(`[Wakeword] Process exited with code ${code}`);
    wakewordProcess = null;
  });
  
  console.log('[Wakeword] Detection started');
}

const server = net.createServer((socket) => {
  console.log("Raspberry Pi connected");

  socket.on('data', (data) => {
    const message = data.toString().trim();
    if (message === 'wakeword-detected') {
      console.log("Wakeword detected from Pi");

      // Send to renderer process
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("wakeword-detected");
        mainWindow.webContents.once('did-finish-load', () => {
        // Introduce a slight delay to ensure DOM is fully interactive
        setTimeout(() => {
          mainWindow.webContents.send('start-recording');
        }, 500); // 500 milliseconds delay
      });
      }
    }
  });

  socket.on('error', (err) => {
    console.error("Socket error:", err);
  });

  socket.on('close', () => {
    console.log("Raspberry Pi disconnected");
  });
});

server.listen(PORT, () => {
  console.log(`Listening for wakeword on port ${PORT}`);
});



function loadRooms() {
  const yamlPath = path.join(__dirname, '..', 'config', 'rooms.yaml');
  const fileContents = fs.readFileSync(yamlPath, 'utf8');
  const data = yaml.load(fileContents);
  return data.rooms;
}


function resetIdleTimer() {
  clearTimeout(idleTimeout);
  idleTimeout = setTimeout(() => {
    mainWindow.loadFile('../front-end/idle.html');
  }, 100000); // 10 seconds
}

// async function runAssistantThread(assistantId, userMessage) {
//   // 1. Create thread
//   const thread = await client.beta.threads.create();

//   // 2. Add message to thread
//   await client.beta.threads.messages.create(thread.id, {
//     role: "user",
//     content: userMessage
//   });

//   // 3. Run assistant
//   const run = await client.beta.threads.runs.create(thread.id, {
//     assistant_id: assistantId
//   });

//   // 4. Wait for completion
//   let runStatus;
//   do {
//     await new Promise(r => setTimeout(r, 500));
//     runStatus = await client.beta.threads.runs.retrieve(
//       thread.id,
//       run.id
//     );
//   } while (runStatus.status !== "completed");

//   // 5. Get messages
//   const messages = await client.beta.threads.messages.list(thread.id);

//   // Get latest assistant message
//   const assistantMessage = messages.data.find(
//     msg => msg.role === "assistant"
//   );

//   return assistantMessage?.content?.[0]?.text?.value;
// }


// async function askAssistant(threadId, assistantId, userMessage) {
//   if (!threadId) throw new Error("threadId is required");

//   // add user message
//   await client.beta.threads.messages.create(threadId, {
//     role: "user",
//     content: userMessage,
//   });

//   // run assistant
//   let run = await client.beta.threads.runs.create(threadId, {
//     assistant_id: assistantId,
//   });

//   // poll
//   while (run.status === "queued" || run.status === "in_progress") {
//     await new Promise(r => setTimeout(r, 1000));
//     run = await client.beta.threads.runs.retrieve(threadId, run.id);
//   }

//   // get messages
//   const messages = await client.beta.threads.messages.list(threadId);

//   return messages.data
//     .filter(m => m.role === "assistant")
//     .map(m => m.content[0].text.value);
// }

function getAmclPose() {
  return new Promise((resolve, reject) => {
    const cmd = `
      ros2 topic echo /amcl_pose --once |
      awk '/position:/ {getline; x=$2; getline; y=$2; getline; z=$2; print x, y, z}'
    `;

    exec(cmd, { shell: "/bin/bash" }, (error, stdout) => {
      if (error) return reject(error);

      const output = stdout.trim();
      if (!output) return reject(new Error("Empty output"));

      const [x, y, z] = output.split(/\s+/).map(Number);

      resolve({ x, y, z }); // ✅ floats
    });
  });
}



function setRos2Param(nodeName, paramName, value) {
  return new Promise((resolve, reject) => {
    const cmd = `ros2 param set ${nodeName} ${paramName} "${value}"`;

    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        reject(stderr || error.message);
        return;
      }
      resolve(stdout.trim());
    });
  });
}

function publishCmdVel({ linearX = 0.0, angularZ = 0.0 }) {
  const msg = `{linear: {x: ${linearX}}, angular: {z: ${angularZ}}}`;
  return new Promise((resolve, reject) => {
    exec(
      `ros2 topic pub --once /cmd_vel geometry_msgs/msg/Twist "${msg}"`,
      (err, stdout, stderr) => {
        if (err) reject(stderr || err.message);
        else resolve(stdout.trim());
      }
    );
  });
}

async function executePlan(plan) {
  for (const step of plan) {
    console.log("Executing step:", step);

    if (step.item === "move") {
      console.log("MOVE →", step.objective);
      await handleMove(step.objective);   // ⬅️ WAIT HERE
    }

    else if (step.item === "vision") {
      console.log("VISION →", step.objective);
      await handleVision(step);           // ⬅️ WAIT HERE
    }

    else if (step.item === "speak") {
      console.log("SPEAK →", step.objective);
      await handleSpeak(step.objective);  // ⬅️ WAIT HERE
    }

    else {
      console.log("UNKNOWN →", step.item);
    }
  }

  console.log("✅ Plan finished");
}

function visionRotateScan(objective) {
  // 1. Set target
  setRos2Param(
    "/camera_subscriber",
    "target_class",
    objective
  );

  // 2. Rotate
  publishCmdVel({ angularZ: 0.5 });

  // 3. Do nothing (wait 1 minute)
  sleep(60_000);

  // 4. Stop robot
  publishCmdVel({ angularZ: 0.0 });

  // 5. Reset target
  setRos2Param(
    "/camera_subscriber",
    "target_class",
    "cat"
  );
}



async function visionRotateScanAsync(objective) {
  await setRos2Param("/camera_subscriber", "target_class", objective);
  await publishCmdVel({ angularZ: 0.5 });
  await sleep(60_000);
  await publishCmdVel({ angularZ: 0.0 });
  await setRos2Param("/camera_subscriber", "target_class", "xhsqwoidhq");
}

async function handleSpeak(text) {
  console.log(`🗣️ SPEAKING (dummy): "${text}"`);

  // Simulate TTS duration (adjust as you like)
  const estimatedMs = Math.max(1000, text.length * 50);
  await sleep(estimatedMs);

  console.log("🗣️ SPEAK finished");
}

async function handleVision(step) {
  if (step.hold_pair_exist === true) {
    await setRos2Param(
      "/camera_subscriber",
      "target_class",
      step.objective
    );
  } else {
    await visionRotateScanAsync(step.objective);
  }
}


async function handleMove(objective) {
  try {
    // 1️⃣ get pose
    const pose = await getAmclPose();
    console.log("AMCL Pose:", pose);
    
    const thread = await client.beta.threads.create();
    const threadIdtest = thread.id;
    console.log(threadIdtest)
    // await client.beta.threads.retrieve(threadIdtest);
    

    // const assistantId = "asst_7s40SyOGSjPbMOmVAiKyCeOG";
    const assistantId = "asst_BCaflHzd6dkCYNlBCAnKKeEO";


    // 3️⃣ format string
    const passed_user_str = `current location = ${JSON.stringify(pose)}, objective = ${objective}`;
    console.log(passed_user_str);
    
      // Create or retrieve thread
    // const thread = await openai.beta.threads.create()

// Add message to thread
    const userMessage = await client.beta.threads.messages.create(thread.id, {
      role: 'user',
      content: passed_user_str
    })

    console.log('User message:', userMessage)

    // Run the thread and wait for the result
    const run = await client.beta.threads.runs.createAndPoll(thread.id, {
      assistant_id: String(assistantId),
      // max_output_tokens: 150,   // assistant response length
    })

    console.log('Run:', run);

    // Get messages
    const messages = await client.beta.threads.messages.list(run.thread_id);
    console.log('Messages:',messages.data[0].content[0].text.value);
    console.log(typeof messages.data[0].content[0].text.value)
    const json_goal = JSON.parse(messages.data[0].content[0].text.value)
    const room_goal = json_goal.room_names
    // navigateToRoom(room_goal)
    // navigateToRoom("front_office")
    await navigateToRoomAsync(room_goal);

    // await navigateToRoomAsync("front_office");

  } catch (err) {
    console.error("Error handling move step:", err);
  }
  
}

function navigateToRoomAsync(roomName) {
  return new Promise((resolve, reject) => {
    let locations;
    try {
      const file = fs.readFileSync(path.join(__dirname, '..', 'config', 'coordinat.yaml'), 'utf8');
      locations = yaml.load(file);
    } catch (e) {
      return reject(e);
    }

    const { x, y, theta } = locations[roomName];

    const yawRad = theta * Math.PI / 180;
    const qz = Math.sin(yawRad / 2);
    const qw = Math.cos(yawRad / 2);

    const cmd = `
      ros2 action send_goal /navigate_to_pose nav2_msgs/action/NavigateToPose "
      {pose: {header: {frame_id: 'map'},
      pose: {position: {x: ${x}, y: ${y}, z: 0.0},
      orientation: {z: ${qz}, w: ${qw}}}}}"
    `;

    const child = exec(cmd);

    child.on('close', () => {
      console.log("🧭 Navigation command sent, waiting for completion...");
    });

    // Wait until robot reaches goal
    const interval = setInterval(async () => {
      const reached = await checkSpawnCondition(); // your distance < 0.1 check
      if (reached) {
        clearInterval(interval);
        console.log("✅ Navigation finished");
        resolve();
      }
    }, 2000);
  });
}


function navigateToRoom(roomName) {
  let locations;
  try {
    const file = fs.readFileSync(path.join(__dirname, '..', 'config', 'coordinat.yaml'), 'utf8');
    // const file = fs.readFileSync('coordinat2.yaml', 'utf8');
    locations = yaml.load(file);
  } catch (e) {
    console.error('Failed to load YAML:', e.message);
    return;
  }

  if (!locations || !(roomName in locations)) {
    console.error(`Room "${roomName}" not found in locations!`);
    return;
  }

  const { x, y, theta } = locations[roomName];

  // Convert degrees to quaternion
  const toRadians = deg => deg * (Math.PI / 180);
  const yawRad = toRadians(theta);
  const qz = Math.sin(yawRad / 2);
  const qw = Math.cos(yawRad / 2);

  // ROS2 command
  const command = `ros2 action send_goal /navigate_to_pose nav2_msgs/action/NavigateToPose "{pose: {header: {frame_id: 'map'}, pose: {position: {x: ${x}, y: ${y}, z: 0.0}, orientation: {x: 0.0, y: 0.0, z: ${qz}, w: ${qw}}}}}"`;

  console.log(`Executing command: ${command}`);
  exec(command, (error, stdout, stderr) => {
    if (error) {
      console.error('ROS2 command failed:', stderr || error.message);
      return;
    }
    console.log('ROS2 command output:', stdout.trim());
  });
}

app.whenReady().then(() => {
  createWindow();
  startNavigationMonitoring();
  // startWakewordDetection();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (wakewordProcess) {
    wakewordProcess.kill();
  }
    // Clear navigation monitoring interval
  if (navigationCheckInterval) {
    clearInterval(navigationCheckInterval);
  }
  // Kill all tracked child processes
  childProcesses.forEach(cp => {
    if (cp.process && !cp.process.killed) {
      cp.process.kill();
    }
  });
  if (process.platform !== 'darwin') app.quit();
});


ipcMain.on('set-volume', (event, value) => {
  const cmd = `pactl set-sink-volume @DEFAULT_SINK@ ${value}%`;
  exec(cmd, (error, stdout, stderr) => {
    if (error) {
      console.error('Volume set failed:', error);
    }
  });
});

// 🔔 Handle the IPC event from the renderer
ipcMain.on("wakeword-detected", () => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("wakeword-detected");
  }
});


ipcMain.on('set-brightness', (event, value) => {
  exec(`sudo brightnessctl set ${value}%`, (error) => {
    if (error) console.error('Brightness set failed:', error);
  });
});

ipcMain.handle('get-rooms', async () => {
  return loadRooms(); // sent to preload via ipcRenderer.invoke()
});

ipcMain.handle('run-script', async (event, roomIndex) => {
  return new Promise((resolve, reject) => {
    let locations;
    try {
      const file = fs.readFileSync(path.join(__dirname, '..', 'config', 'coordinat2.yaml'), 'utf8');
      locations = yaml.load(file);
    } catch (e) {
      return reject(`Failed to load YAML: ${e.message}`);
    }

    const rooms = Object.keys(locations);

    // Convert 1-based input to 0-based index
    const actualIndex = roomIndex - 1;

    if (actualIndex < 0 || actualIndex >= rooms.length) {
      return reject(`Invalid room index: ${roomIndex}`);
    }

    const roomName = rooms[actualIndex];
    console.log(`Selected room from index ${roomIndex} (actual index ${actualIndex}): ${roomName}`);

    try {
      navigateToRoom(roomName);
      resolve(`Navigation to "${roomName}" started`);
    } catch (err) {
      reject(err);
    }
  });
});


// ipcMain.handle('run-script', async (event, scriptName) => {
//   return new Promise((resolve, reject) => {
//     exec(`python3 scripts/${scriptName}`, (error, stdout, stderr) => {
//       if (error) {
//         console.error(`Error running script ${scriptName}:`, stderr);
//         reject(stderr);
//         return;
//       }
//       resolve(stdout);
//     });
//   });
// });

ipcMain.handle('send-text', async (event, userText) => {
  return new Promise((resolve, reject) => {
    // Spawn python process with userText as argument or via stdin
    const pythonProcess = spawn('python3', [path.join(__dirname, '..', 'scripts', 'process_text.py'), userText]);

    let dataString = '';

    pythonProcess.stdout.on('data', (data) => {
      dataString += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      console.error(`Python stderr: ${data}`);
    });

    pythonProcess.on('close', (code) => {
      if (code === 0) {
        resolve(dataString); // this should be your GPT response text
      } else {
        reject(`Python script exited with code ${code}`);
      }
    });
  });
});



// Handle Python execution
ipcMain.handle('execute-python', (event, scriptName) => {
  return new Promise((resolve, reject) => {
    exec(`python3 ${path.join(__dirname, '..', 'scripts', scriptName)}.py`, (error, stdout, stderr) => {
      if (error) {
        reject(stderr);
      } else {
        resolve(stdout);
      }
    });
  });
});

ipcMain.handle('record-wav', () => {
  return new Promise((resolve, reject) => {
    const rec = spawn('python3', [path.join(__dirname, '..', 'scripts', 'record_audio.py'), path.join(__dirname, '..', 'media', 'sounds', 'recorded.wav'), '5']);
    rec.stdout.on('data', data => console.log(`[Record] ${data.toString().trim()}`));
    rec.stderr.on('data', err => console.error(`[Record Error] ${err.toString().trim()}`));
    rec.on('close', () => resolve('done'));
    rec.on('error', reject);
  });
});

ipcMain.handle('process-wav', () => {
  return new Promise((resolve, reject) => {
    const proc = spawn('python3', [path.join(__dirname, '..', 'scripts', 'process_audio.py'), path.join(__dirname, '..', 'media', 'sounds', 'recorded.wav')]);
    let finalOutput = '';
    proc.stdout.on('data', async data => {
      const out = data.toString();
      console.log(`[Process] ${out.trim()}`);
      finalOutput += out;
      const match = out.match(/ASD(.*?)ASD/);

      console.log("flag here"); 
      flag_tes = match[1].trim();
      console.log(typeof flag_tes);
      console.log(flag_tes)
      json_tes1 = JSON.parse(flag_tes);
      console.log(json_tes1);
      const plan = json_tes1.refined_plan;
      await executePlan(plan);
      
      // for (const step of plan) {
      //   console.log(step)
      //   if (step.item === "move") {
      //     // TODO: handle move
      //       console.log("MOVE →", step.objective);

      //       (async () => {
      //         try {
      //           // 1️⃣ get pose
      //           const pose = await getAmclPose();
      //           console.log("AMCL Pose:", pose);
                
      //           const thread = await client.beta.threads.create();
      //           const threadIdtest = thread.id;
      //           console.log(threadIdtest)
      //           // await client.beta.threads.retrieve(threadIdtest);
                

      //           // const assistantId = "asst_7s40SyOGSjPbMOmVAiKyCeOG";
      //           const assistantId = "asst_BCaflHzd6dkCYNlBCAnKKeEO";


      //           // 3️⃣ format string
      //           const passed_user_str = `current location = ${JSON.stringify(pose)}, objective = ${step.objective}`;
      //           console.log(passed_user_str);
                
      //            // Create or retrieve thread
      //           // const thread = await openai.beta.threads.create()

      //       // Add message to thread
      //           const userMessage = await client.beta.threads.messages.create(thread.id, {
      //             role: 'user',
      //             content: passed_user_str
      //           })

      //           console.log('User message:', userMessage)

      //           // Run the thread and wait for the result
      //           const run = await client.beta.threads.runs.createAndPoll(thread.id, {
      //             assistant_id: String(assistantId),
      //             // max_output_tokens: 150,   // assistant response length
      //           })

      //           console.log('Run:', run);

      //           // Get messages
      //           const messages = await client.beta.threads.messages.list(run.thread_id);
      //           console.log('Messages:',messages.data[0].content[0].text.value);
      //           console.log(typeof messages.data[0].content[0].text.value)
      //           const json_goal = JSON.parse(messages.data[0].content[0].text.value)
      //           const room_goal = json_goal.room_names
      //           navigateToRoom(room_goal)
      //           navigateToRoom("front_office")
                

      //         } catch (err) {
      //           console.error("Error handling move step:", err);
      //         }

      //       })();
      //   } 
      //   else if (step.item === "vision") {
          
      //     if (step.hold_pair_exist === true) {
      //       // vision + pair exists
      //       (async () => {
      //         try {
              
      //           await setRos2Param(
      //             "/camera_subscriber",
      //             "target_class",
      //             step.objective
      //           );
      //           } catch (err) {
      //           console.error("Error handling move step:", err);
      //         }
      //       })();

      //       console.log("VISION (pair) →", step.objective);
      //     } else {
      //       // vision + no pair
      //       (async () => {
      //         try {
      //           await visionRotateScan(step.objective);
      //         } catch (err) {
      //           console.error("Error handling vision step:", err);
      //         }
      //       })();
      //       console.log("VISION (no pair) →", step.objective);
            
      //     }
      //   }
      //   else if (step.item === "speak") {
      //     // TODO: handle speak
      //     console.log("SPEAK →", step.objective);
      //   } 
      //   else {
      //     console.log("UNKNOWN  →", step.item);
      //   }
      // }
    });

    proc.stderr.on('data', err => console.error(`[Process Error] ${err.toString().trim()}`));
    proc.on('close', () => resolve(finalOutput));
    proc.on('error', reject);
  });
});
