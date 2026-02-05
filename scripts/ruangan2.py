# print("Publish ruangan B
# 
import tkinter as tk
from tkinter import messagebox
from gptdemo import send_nav_to_pose

def show_warning():
    root = tk.Tk()
    root.withdraw()  # Hide the root window
    messagebox.showwarning("Peringatan", "Publish ruangan B")
    
    root.destroy()

if __name__ == "__main__":
    show_warning()