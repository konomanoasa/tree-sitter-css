cmake_minimum_required(VERSION 3.21)

option(TREE_SITTER_BUILD_C_TEST "Build the C binding test" OFF)
if(TREE_SITTER_BUILD_C_TEST)
  if(NOT DEFINED ENV{VCPKG_ROOT})
    message(FATAL_ERROR "Set VCPKG_ROOT to build the C binding test.")
  endif()
  set(CMAKE_TOOLCHAIN_FILE "$ENV{VCPKG_ROOT}/scripts/buildsystems/vcpkg.cmake")
  set(VCPKG_INSTALLED_DIR "${CMAKE_CURRENT_SOURCE_DIR}/vcpkg_installed" CACHE PATH "Local vcpkg packages")
  set(CMAKE_BUILD_TYPE Release CACHE STRING "Build type")
  set(CMAKE_EXPORT_COMPILE_COMMANDS ON)
  set(BUILD_SHARED_LIBS OFF)
endif()

file(READ tree-sitter.json manifest)
string(JSON VERSION GET "${manifest}" metadata version)
string(JSON DESCRIPTION GET "${manifest}" metadata description)
string(JSON HOMEPAGE_URL GET "${manifest}" metadata links repository)
project(tree-sitter-css
  VERSION "${VERSION}"
  DESCRIPTION "${DESCRIPTION}"
  HOMEPAGE_URL "${HOMEPAGE_URL}"
  LANGUAGES C
)

include(GNUInstallDirs)
option(BUILD_SHARED_LIBS "Build shared libraries" ON)
option(TREE_SITTER_REUSE_ALLOCATOR "Reuse the Tree-sitter allocator" OFF)

set_property(DIRECTORY APPEND PROPERTY CMAKE_CONFIGURE_DEPENDS tree-sitter.json src/parser.c)
file(STRINGS src/parser.c abi REGEX "^#define LANGUAGE_VERSION [0-9]+$")
string(REGEX MATCH "[0-9]+" abi "${abi}")

add_library(tree-sitter-css
  src/parser.c src/scanner.c
  inline_css/src/parser.c inline_css/src/scanner.c
)
target_include_directories(tree-sitter-css
  PRIVATE src
  INTERFACE
    "$<BUILD_INTERFACE:${CMAKE_CURRENT_SOURCE_DIR}/bindings/c>"
    "$<INSTALL_INTERFACE:${CMAKE_INSTALL_INCLUDEDIR}>"
)
target_compile_definitions(tree-sitter-css PRIVATE
  $<$<BOOL:${TREE_SITTER_REUSE_ALLOCATOR}>:TREE_SITTER_REUSE_ALLOCATOR>
  $<$<CONFIG:Debug>:TREE_SITTER_DEBUG>
)
set_target_properties(tree-sitter-css PROPERTIES
  C_STANDARD 17
  C_STANDARD_REQUIRED ON
  C_EXTENSIONS OFF
  C_VISIBILITY_PRESET hidden
  POSITION_INDEPENDENT_CODE ON
  SOVERSION "${abi}.${PROJECT_VERSION_MAJOR}"
)

file(RELATIVE_PATH to_prefix "${CMAKE_INSTALL_FULL_LIBDIR}/pkgconfig" "${CMAKE_INSTALL_PREFIX}")
set(PREFIX "\${pcfiledir}/${to_prefix}")
foreach(dir LIBDIR INCLUDEDIR)
  file(RELATIVE_PATH relative "${CMAKE_INSTALL_PREFIX}" "${CMAKE_INSTALL_FULL_${dir}}")
  set(${dir} "\${prefix}/${relative}")
endforeach()
configure_file(bindings/c/tree-sitter-css.pc.in tree-sitter-css.pc @ONLY)

install(TARGETS tree-sitter-css)
install(FILES bindings/c/tree_sitter/tree-sitter-css.h DESTINATION "${CMAKE_INSTALL_INCLUDEDIR}/tree_sitter")
install(FILES "${CMAKE_CURRENT_BINARY_DIR}/tree-sitter-css.pc" DESTINATION "${CMAKE_INSTALL_LIBDIR}/pkgconfig")

set(css_query "${CMAKE_CURRENT_SOURCE_DIR}/queries/highlights.scm")
set(inline_css_query "${CMAKE_CURRENT_SOURCE_DIR}/inline_css/queries/highlights.scm")
set(highlights "${css_query}" "${inline_css_query}")
install(FILES "${css_query}" DESTINATION "${CMAKE_INSTALL_DATADIR}/tree-sitter/queries/css")
install(FILES "${inline_css_query}" DESTINATION "${CMAKE_INSTALL_DATADIR}/tree-sitter/queries/inline_css")

add_custom_target(ts-test
  COMMAND node scripts/tree-sitter.js test-corpus --rebuild
  WORKING_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}"
)

if(TREE_SITTER_BUILD_C_TEST)
  set(runtime "${VCPKG_INSTALLED_DIR}/${VCPKG_TARGET_TRIPLET}")
  find_package(unofficial-tree-sitter CONFIG REQUIRED PATHS "${runtime}" NO_DEFAULT_PATH)
  add_executable(css-binding-test test/c/bindings.test.c)
  target_compile_options(css-binding-test PRIVATE -UNDEBUG)
  target_link_libraries(css-binding-test PRIVATE
    tree-sitter-css
    unofficial::tree-sitter::tree-sitter
  )
  set_target_properties(css-binding-test PROPERTIES
    C_STANDARD 17
    C_STANDARD_REQUIRED ON
    C_EXTENSIONS OFF
  )
  enable_testing()
  add_test(NAME css-binding COMMAND css-binding-test ${highlights})
  file(WRITE "${CMAKE_CURRENT_BINARY_DIR}/runtime-prefix.txt" "${runtime}\n")
endif()
