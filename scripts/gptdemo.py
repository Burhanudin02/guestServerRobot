import subprocess
import math

def send_nav_to_pose(x: float, y: float, theta_deg: float, frame_id: str = "map"):
    """
    Sends a single navigation goal pose using ros2 topic pub --once.

    Args:
        x (float): X position in meters.
        y (float): Y position in meters.
        theta_deg (float): Orientation in degrees (-180 to 180).
        frame_id (str): Coordinate frame, default is "map".

    Returns:
        tuple: (stdout, stderr) from the subprocess command.
    """
    # Convert degrees to radians
    theta_rad = math.radians(theta_deg)

    # Convert yaw (theta) to quaternion (z, w)
    z = math.sin(theta_rad / 2.0)
    w = math.cos(theta_rad / 2.0)

    # Build the command
    pose_msg = (
        f"{{header: {{frame_id: '{frame_id}'}}, "
        f"pose: {{position: {{x: {x}, y: {y}, z: 0.0}}, "
        f"orientation: {{z: {z}, w: {w}}}}}}}"
    )

    cmd = [
        "ros2", "topic", "pub", "--once",
        "/goal_pose",
        "geometry_msgs/msg/PoseStamped",
        pose_msg
    ]

    # Optional: Source ROS 2 setup script (if needed)
    shell_cmd = f"source /opt/ros/humble/setup.bash && {' '.join(cmd)}"

    # Run in shell so environment sourcing works
    result = subprocess.run(shell_cmd, shell=True, executable="/bin/bash",
                            capture_output=True, text=True)

    return result.stdout, result.stderr