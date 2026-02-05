# print("Publish ruangan A")
import tkinter as tk
from tkinter import messagebox

def show_warning():
    root = tk.Tk()
    root.withdraw()  # Hide the root window
    messagebox.showwarning("Peringatan", "Publish ruangan A")
    root.destroy()

if __name__ == "__main__":
    show_warning()