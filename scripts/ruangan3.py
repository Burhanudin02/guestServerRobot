# print("Publish ruangan C")

import tkinter as tk
from tkinter import messagebox
from nav_gpt import NavGpt  # Assuming your class is in nav_gpt.py
import rclpy


def show_warning():
    root = tk.Tk()
    root.withdraw()  # Hide the root window
    messagebox.showwarning("Peringatan", "Publish ruangan C")
    root.destroy()
    
def pose():
    rclpy.init()
    node = NavGpt()
    command = {
        "service": "/goToPose",
        "args": {"x": 1.0, "y": 2.0, "theta": 1.57}
    }
    node.execute_command(command)
    node.destroy_node()
    rclpy.shutdown()

if __name__ == "__main__":
    pose()
    show_warning()