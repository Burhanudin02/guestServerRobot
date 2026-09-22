import rclpy
from rclpy.node import Node
from nav_msgs.srv import Nav2Gpt  # Replace with your actual service type
import time

class NavGpt(Node):
    def __init__(self):
        super().__init__('nav_gpt')
        self.cli = self.create_client(Nav2Gpt, '/goToPose')
        
        # Wait for service to become available
        while not self.cli.wait_for_service(timeout_sec=1.0):
            self.get_logger().info('Service /goToPose not available, waiting...')
        self.get_logger().info('Connected to /goToPose')

        self.req = Nav2Gpt.Request()

    def execute_command(self, command: dict):
        service = command.get("service")
        args = command.get("args", {})

        if service == "/goToPose":
            x = args.get("x", 0.0)
            y = args.get("y", 0.0)
            theta = args.get("theta", 0.0)

            self.req.x = float(x)
            self.req.y = float(y)
            self.req.theta = float(theta)

            self.get_logger().info(f"Sending goToPose request: x={x}, y={y}, theta={theta}")
            future = self.cli.call_async(self.req)
            rclpy.spin_until_future_complete(self, future)

            if future.result() is not None:
                self.get_logger().info(f"Result: {future.result().success}")
            else:
                self.get_logger().error("Service call failed")
        
        elif service == "/wait":
            wait_time = args.get("duration", 5)
            self.get_logger().info(f"Waiting for {wait_time} seconds...")
            time.sleep(wait_time)

        else:
            self.get_logger().warn(f"Unknown service: {service}")