# Build against the *same* XIFO checkout used for this release.
.DEFAULT_GOAL := all
.PHONY: all clean test FORCE
XIFO_APP ?= ../..
XIFO_CA ?= /etc/ssl/certs/ca-certificates.crt
PYTHON ?= python3
all: XIFO.3dsx

test:
	$(PYTHON) tests/test.py --app "$(XIFO_APP)"

clean:
	rm -rf build XIFO.3dsx XIFO.elf XIFO.smdh XIFO.lst

ifneq ($(filter clean test,$(MAKECMDGOALS)), $(MAKECMDGOALS))
BUILD_NATIVE := 1
endif
ifeq ($(MAKECMDGOALS),)
BUILD_NATIVE := 1
endif

ifeq ($(BUILD_NATIVE),1)
APP_TITLE := XIFO
APP_DESCRIPTION := Forever Offline companion
APP_AUTHOR := XI Forever Offline
include $(DEVKITARM)/3ds_rules

ARCH := -march=armv6k -mtune=mpcore -mfloat-abi=hard -mfpu=vfp -mtp=soft
CURL_LIBS := $(shell bash "$(DEVKITPRO)/portlibs/3ds/bin/arm-none-eabi-pkg-config" --libs libcurl)
ifeq ($(strip $(CURL_LIBS)),)
$(error Install 3ds-curl, 3ds-pkg-config and dependencies with devkitPro)
endif
CXXFLAGS := $(ARCH) -std=gnu++17 -D__3DS__ -O2 -Wall -Wextra -fno-rtti -fno-exceptions \
	-Ibuild -I$(CTRULIB)/include -I$(PORTLIBS)/include
_3DSXFLAGS := --smdh=XIFO.smdh --romfs=build/romfs

build/generated.hpp: FORCE
	$(PYTHON) tools/import_app.py --app "$(XIFO_APP)" --output "$@"

build/fishing_data.hpp: FORCE
	@mkdir -p build
	$(PYTHON) tools/import_fishing.py --app "$(XIFO_APP)" --output "$@"

build/ventures_data.hpp: FORCE
	@mkdir -p build
	$(PYTHON) tools/import_ventures.py --app "$(XIFO_APP)" --output "$@"

build/stable_grid.hpp: FORCE
	@mkdir -p build
	$(PYTHON) tools/import_stable.py --app "$(XIFO_APP)" --output "$@"

build/romfs/ca.pem: FORCE
	@mkdir -p build/romfs
	@grep -q -- '-----BEGIN CERTIFICATE-----' "$(XIFO_CA)"
	@! grep -q -- 'PRIVATE KEY' "$(XIFO_CA)"
	cp "$(XIFO_CA)" "$@"

XIFO.elf: source/main.cpp $(wildcard source/*.hpp) build/generated.hpp build/fishing_data.hpp build/ventures_data.hpp build/stable_grid.hpp
	$(CXX) $(CXXFLAGS) -specs=3dsx.specs $< -L$(CTRULIB)/lib -L$(PORTLIBS)/lib \
		-Wl,--start-group $(CURL_LIBS) -lctru -lm -Wl,--end-group -o $@

XIFO.3dsx: XIFO.elf XIFO.smdh build/romfs/ca.pem
	3dsxtool $< $@ $(_3DSXFLAGS)
endif
