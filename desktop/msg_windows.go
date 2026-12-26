package main

import (
	"syscall"
	"unsafe"
)

func notify(s string) {
	a, _ := syscall.UTF16PtrFromString(s)
	b, _ := syscall.UTF16PtrFromString("Daybloom Private")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(a)), uintptr(unsafe.Pointer(b)), 0x40)
}
