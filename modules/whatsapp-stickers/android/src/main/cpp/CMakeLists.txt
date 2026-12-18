cmake_minimum_required(VERSION 3.22.1)
project(peelwebp LANGUAGES C CXX)
set(CMAKE_POSITION_INDEPENDENT_CODE ON)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
foreach(option ANIM_UTILS CWEBP DWEBP GIF2WEBP IMG2WEBP VWEBP WEBPINFO WEBPMUX EXTRAS)
  set(WEBP_BUILD_${option} OFF CACHE BOOL "" FORCE)
endforeach()
set(WEBP_BUILD_LIBWEBPMUX ON CACHE BOOL "" FORCE)
add_subdirectory(vendor/libwebp-1.6.0)
add_library(peelwebp SHARED encoder.cpp)
target_include_directories(peelwebp PRIVATE vendor/libwebp-1.6.0/src)
target_link_libraries(peelwebp webp webpdemux libwebpmux jnigraphics)
target_link_options(peelwebp PRIVATE "-Wl,-z,max-page-size=16384")

# Build only the JS engine, without QuickJS's file, process or network APIs.
include(FetchContent)
FetchContent_Declare(quickjs
  URL https://codeload.github.com/quickjs-ng/quickjs/tar.gz/refs/tags/v0.18.0
  URL_HASH SHA256=28bcd89aa3683fd2a946537e5ce3f11cc46b5cbf3383c7561aaef3df5ff9f1dd)
FetchContent_Populate(quickjs)
add_library(peeljs SHARED solver.c ${quickjs_SOURCE_DIR}/quickjs.c
  ${quickjs_SOURCE_DIR}/dtoa.c ${quickjs_SOURCE_DIR}/libregexp.c ${quickjs_SOURCE_DIR}/libunicode.c)
target_include_directories(peeljs PRIVATE ${quickjs_SOURCE_DIR})
target_compile_definitions(peeljs PRIVATE _GNU_SOURCE)
target_compile_options(peeljs PRIVATE -O2)
target_link_libraries(peeljs m)
target_link_options(peeljs PRIVATE "-Wl,-z,max-page-size=16384")
